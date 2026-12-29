import { formatDistance } from '../format';
import { currentPosition, getJson, latestOnly, type Page, type Place, pointText, UNREACHABLE } from './api';
import { all, cloneTemplate, one, pressOnly, whenNear } from './dom';
import { isNearGhana } from './geo';
import { openingAt } from './opening-hours';
import { sdkCode, setUpRequestBar, showRequest } from './request-bar';

type Contact = { phone?: string; website?: string };

const LIMIT = 100;
const FIRST_SHOWN = 7;
const NEAR_ME = 'me';
const NEAR_RADIUS = 50_000;
const MINUTE_MS = 60_000;

const NAMELESS = ['library', 'public library', 'community library', 'event centre', 'conference hall', 'hall', 'comp'];

const hasName = ({ display_name: name }: Place) => !NAMELESS.includes(name.trim().toLowerCase());

const firstOf = (value: unknown) => (Array.isArray(value) ? value[0] : value) as string | undefined;

const factsOf = ({ attributes }: Place) => attributes as Record<string, unknown>;

function contactOf(place: Place): Contact {
  const { phone, website } = factsOf(place);
  const site = firstOf(website);

  return { phone: firstOf(phone), website: site?.startsWith('http') ? site : undefined };
}

function usefulness(place: Place, now: Date) {
  const { phone, website } = contactOf(place);
  const opening = openingAt(factsOf(place).opening_hours, now);

  return (opening?.open ? 4 : 0) + (opening ? 2 : 0) + (phone ? 1 : 0) + (website ? 1 : 0);
}

function showHours(row: HTMLElement, place: Place, now: Date) {
  const opening = openingAt(factsOf(place).opening_hours, now);
  const hours = one(row, '[data-hours]');

  hours.textContent = opening?.text ?? '';
  hours.toggleAttribute('data-now', !!opening?.open);
}

async function getAll(path: string): Promise<Place[]> {
  const places: Place[] = [];
  let cursor: string | null = null;

  do {
    const page: Page<Place> = await getJson(`${path}${cursor ? `&cursor=${cursor}` : ''}`);
    places.push(...page.data);
    cursor = page.next_cursor;
  } while (cursor);

  return places.filter(hasName);
}

const codeFor = (method: string, options: string[]) =>
  sdkCode(
    `const { data } = await placesgh.${method}({`,
    ...options.map((option) => `  ${option},`),
    '});',
    '',
    'for (const place of data) {',
    '  console.log(place.name, place.attributes.opening_hours, place.directions_url);',
    '}',
  );

export function setUpSpaces(root: HTMLElement) {
  const bar = setUpRequestBar(root);
  const kinds = all(root, '[data-kind]');
  const where = one<HTMLSelectElement>(root, '[data-where]');
  const list = one(root, '[data-results]');
  const summary = one(root, '[data-summary]');
  const services = all(root, '[data-services-for]');
  const status = one(root, '[data-status]');
  const more = one<HTMLButtonElement>(root, '[data-more-places]');
  const search = latestOnly(getAll);
  let kind = kinds[0]!;
  let here = '';
  let places: Place[] = [];

  function rowFor(place: Place, index: number, now: Date) {
    const row = cloneTemplate(root, '[data-row]');
    const { phone, website } = contactOf(place);

    row.style.setProperty('--order', String(index % FIRST_SHOWN));
    one(row, '[data-name]').textContent = place.display_name;
    one(row, '[data-address]').textContent = [formatDistance(place.distance_m), place.digital_address, place.address]
      .filter(Boolean)
      .join(' · ');

    showHours(row, place, now);

    const call = one<HTMLAnchorElement>(row, '[data-call]');
    if (phone) call.href = `tel:${phone.replace(/\s/g, '')}`;
    else call.remove();

    const site = one<HTMLAnchorElement>(row, '[data-website]');
    if (website) site.href = website;
    else site.remove();

    const directions = one<HTMLAnchorElement>(row, '[data-directions]');
    directions.href = place.directions_url;
    directions.setAttribute('aria-label', `Directions to ${place.display_name}`);

    return row;
  }

  function show(count: number) {
    const now = new Date();
    list.replaceChildren(...places.slice(0, count).map((place, index) => rowFor(place, index, now)));
    more.hidden = places.length <= count;
    more.textContent = `Show all ${places.length}`;
  }

  function refreshHours() {
    const now = new Date();
    for (const [index, row] of [...list.children].entries()) showHours(row as HTMLElement, places[index]!, now);
  }

  function isRightKind({ display_name: name }: Place) {
    const { keep } = kind.dataset;

    return !keep || new RegExp(keep, 'i').test(name);
  }

  function render(mapped: Place[]) {
    const found = mapped.filter(isRightKind);
    const now = new Date();
    const isNear = where.value === NEAR_ME;
    places = isNear
      ? found
      : found.toSorted((first, second) => usefulness(second, now) - usefulness(first, now) || first.name.localeCompare(second.name));

    const noun = found.length === 1 ? kind.dataset.one : kind.dataset.many;
    summary.textContent = found.length ? `${found.length} ${noun}` : `No ${kind.dataset.many} mapped yet`;
    show(FIRST_SHOWN);
  }

  async function findMe() {
    const point = await currentPosition();
    if (!isNearGhana(point)) throw new Error('Outside Ghana');

    here = pointText(point);
  }

  function requestFor() {
    const { path, method, type } = kind.dataset;
    const filters: [string, string][] = type ? [['type', type]] : [];

    if (where.value === NEAR_ME) filters.push(['near', here], ['radius', String(NEAR_RADIUS)]);
    else if (where.value) filters.push(['region', where.value]);
    filters.push(['limit', String(LIMIT)]);

    const options = filters.map(([name, value]) => (/^\d+$/.test(value) ? `${name}: ${value}` : `${name}: '${value}'`));

    return {
      path: `/v1/${path}?${filters.map(([name, value]) => `${name}=${value}`).join('&')}`,
      code: codeFor(method!, options),
    };
  }

  async function load() {
    const { path, code } = requestFor();
    one(root, '[data-where-word]').textContent = where.selectedOptions[0]!.text.trim();
    for (const block of services) block.hidden = block.dataset.servicesFor !== kind.dataset.services;
    showRequest(bar, { paths: [path], code });

    try {
      const found = await search(path);
      if (!found) return;
      status.textContent = '';
      render(found);
    } catch {
      places = [];
      show(0);
      status.textContent = UNREACHABLE;
    }
  }

  async function changeWhere() {
    if (where.value === NEAR_ME) {
      try {
        await findMe();
      } catch {
        where.selectedIndex = 0;
        await load();
        status.textContent = "We couldn't place you in Ghana, so here's the whole country.";
        return;
      }
    }
    load();
  }

  for (const button of kinds) {
    button.addEventListener('click', () => {
      kind = button;
      pressOnly(kinds, kind);
      load();
    });
  }

  where.addEventListener('change', changeWhere);
  more.addEventListener('click', () => show(places.length));

  setInterval(refreshHours, MINUTE_MS);
  document.addEventListener('visibilitychange', refreshHours);

  whenNear(root, load);
}
