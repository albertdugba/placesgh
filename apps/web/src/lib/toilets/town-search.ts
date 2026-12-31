import type { Locality } from '@placesgh/sdk';
import { getJson, latestOnly, type Page, type Point, UNREACHABLE } from '../demos/api';
import { cloneTemplate, one } from '../demos/dom';

type Options = { root: HTMLElement; onChoose: (name: string, point: Point) => void };

const TYPING_PAUSE_MS = 220;
const MIN_LENGTH = 2;

const findTowns = (query: string) => getJson<Page<Locality>>(`/v1/localities?q=${encodeURIComponent(query)}&limit=6`);

export function setUpTownSearch({ root, onChoose }: Options) {
  const form = one<HTMLFormElement>(root, '[data-search]');
  const input = one<HTMLInputElement>(form, 'input');
  const results = one(root, '[data-towns-found]');
  const status = one(root, '[data-search-status]');
  const search = latestOnly(findTowns);
  let timer: ReturnType<typeof setTimeout>;

  function townRow({ name, region, location }: Locality) {
    const row = cloneTemplate(root, '[data-place-row]');
    one(row, '[data-title]').textContent = name;
    one(row, '[data-side]').textContent = region?.name ?? '';
    one(row, 'button').addEventListener('click', () => {
      input.value = '';
      clear();
      onChoose(name, location);
    });

    return row;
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
      const page = await search(query);
      if (!page || input.value.trim() !== query) return;
      results.replaceChildren(...page.data.map(townRow));
      status.textContent = page.data.length ? '' : `We don't know a town called “${query}”.`;
    } catch {
      status.textContent = UNREACHABLE;
    }
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(find, TYPING_PAUSE_MS);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    one<HTMLButtonElement>(results, 'button')?.click();
  });
}
