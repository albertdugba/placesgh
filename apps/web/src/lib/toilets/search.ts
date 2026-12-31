import type { Locality } from '@placesgh/sdk';
import { getJson, latestOnly, type Page, type Point, UNREACHABLE } from '../demos/api';
import { cloneTemplate, one } from '../demos/dom';
import { type Address, locateAddress, looksLikeAddress, readAddress, type Spot, toiletsAt } from './address-search';
import { type Toilet, USE_NAMES } from './toilets';

type Options = {
  root: HTMLElement;
  toilets: () => Toilet[];
  onChooseTown: (name: string, point: Point) => void;
  onChooseAddress: (address: Address, spot: Spot) => void;
  onOpenToilet: (id: string) => void;
};

type Row = { title: string; side: string; onClick: () => void };

type Found = { rows: Row[]; message: string };

const TYPING_PAUSE_MS = 220;
const MIN_LENGTH = 2;
const MOST_TOILETS = 6;

const findTowns = (query: string) => getJson<Page<Locality>>(`/v1/localities?q=${encodeURIComponent(query)}&limit=6`);

const message = (rows: Row[], text: string): Found => ({ rows, message: rows.length ? '' : text });

export function setUpSearch({ root, toilets, onChooseTown, onChooseAddress, onOpenToilet }: Options) {
  const form = one<HTMLFormElement>(root, '[data-search]');
  const input = one<HTMLInputElement>(form, 'input');
  const results = one(root, '[data-towns-found]');
  const status = one(root, '[data-search-status]');
  const search = latestOnly(findRows);
  let timer: ReturnType<typeof setTimeout>;

  function resultRow({ title, side, onClick }: Row) {
    const row = cloneTemplate(root, '[data-place-row]');
    one(row, '[data-title]').textContent = title;
    one(row, '[data-side]').textContent = side;
    one(row, 'button').addEventListener('click', () => {
      input.value = '';
      clear();
      onClick();
    });

    return row;
  }

  const townRow = ({ name, region, location }: Locality): Row => ({
    title: name,
    side: region?.name ?? '',
    onClick: () => onChooseTown(name, location),
  });

  const toiletRow = ({ id, name, area, code, use }: Toilet): Row => ({
    title: name ?? `Toilet, ${area}`,
    side: code ?? USE_NAMES[use],
    onClick: () => onOpenToilet(id),
  });

  async function findAddress(address: Address): Promise<Found> {
    const here = toiletsAt(toilets(), address).slice(0, MOST_TOILETS).map(toiletRow);
    if (address.full && here.length) return { rows: here, message: '' };

    const spot = await locateAddress(address);
    const near = spot && { title: `Near ${address.full ?? address.area}`, side: '', onClick: () => onChooseAddress(address, spot) };

    return message([...(near ? [near] : []), ...here], `We can't place ${address.full ?? address.area} yet. Try the town instead.`);
  }

  async function findRows(query: string): Promise<Found> {
    const address = readAddress(query);
    if (address) return findAddress(address);
    if (looksLikeAddress(query)) return { rows: [], message: 'Keep going, like GA-142-3076.' };

    const { data } = await findTowns(query);

    return message(data.map(townRow), `We don't know a town called “${query}”.`);
  }

  function clear() {
    results.replaceChildren();
    status.textContent = '';
    root.toggleAttribute('data-searching', input.value.trim().length >= MIN_LENGTH);
  }

  async function find() {
    const query = input.value.trim();
    if (query.length < MIN_LENGTH) return clear();

    root.toggleAttribute('data-searching', true);

    try {
      const found = await search(query);
      if (!found || input.value.trim() !== query) return;
      results.replaceChildren(...found.rows.map(resultRow));
      status.textContent = found.message;
    } catch {
      status.textContent = UNREACHABLE;
    }
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(find, TYPING_PAUSE_MS);
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearTimeout(timer);
    await find();
    one<HTMLButtonElement>(results, 'button')?.click();
  });
}
