import { iconFor, svgOf } from '../map-icons';
import { getPlaces, latestOnly, type Place, UNREACHABLE } from './api';
import { all, cloneTemplate, one } from './dom';
import { sdkCode, setUpRequestBar, showRequest } from './request-bar';

const TYPING_PAUSE_MS = 220;
const MIN_LENGTH = 2;
const LIMIT = 5;

const pathFor = (query: string) => `/v1/places?q=${encodeURIComponent(query)}&limit=${LIMIT}`;

const codeFor = (query: string) =>
  sdkCode(
    `const { data } = await placesgh.places.list({ q: ${JSON.stringify(query)}, limit: ${LIMIT} });`,
    '',
    'for (const place of data) {',
    '  console.log(place.name, place.address);',
    '}',
  );

function resultRow(root: HTMLElement, place: Place) {
  const row = cloneTemplate(root, '[data-row]');
  one(row, '[data-icon]').innerHTML = svgOf(iconFor(place.category));
  one(row, '[data-name]').textContent = place.display_name;
  one(row, '[data-address]').textContent = place.address;
  one<HTMLAnchorElement>(row, 'a').href = place.directions_url;

  return row;
}

export function setUpSearch(root: HTMLElement) {
  const input = one<HTMLInputElement>(root, '[data-query]');
  const list = one(root, '[data-results]');
  const status = one(root, '[data-status]');
  const bar = setUpRequestBar(root);
  const getLatest = latestOnly(getPlaces);
  let timer: ReturnType<typeof setTimeout>;

  function render(places: Place[], query: string) {
    list.replaceChildren(...places.map((place) => resultRow(root, place)));
    status.textContent = places.length ? '' : `Nothing in Ghana matches “${query}”.`;
  }

  async function search() {
    const query = input.value.trim();

    if (query.length < MIN_LENGTH) {
      list.replaceChildren();
      status.textContent = 'Type at least two letters.';
      return;
    }

    showRequest(bar, { paths: [pathFor(query)], code: codeFor(query) });

    try {
      const page = await getLatest(pathFor(query));
      if (page && input.value.trim() === query) render(page.data, query);
    } catch {
      list.replaceChildren();
      status.textContent = UNREACHABLE;
    }
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(search, TYPING_PAUSE_MS);
  });

  for (const button of all(root, '[data-try]')) {
    button.addEventListener('click', () => {
      input.value = button.dataset.try!;
      search();
    });
  }

  search();
}
