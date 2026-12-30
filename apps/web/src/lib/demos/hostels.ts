import { getPlaces, latestOnly, type Place, pointText, UNREACHABLE } from './api';
import { createCampusScene } from './campus-scene';
import { CAMPUSES } from './campuses';
import { all, cloneTemplate, one, pressOnly, whenNear } from './dom';
import { metresBetween } from './geo';
import { comforts, contactsOf, nicknameOf, whereabouts } from './hostel-facts';
import { createDrawnMap, type HostelMap } from './hostel-map';
import { sdkCode, setUpRequestBar, showRequest } from './request-bar';
import { findWalk } from './walk';

const FARTHEST = 2000;
const LIMIT = 100;
const ENOUGH = 9;
const SAME_BUILDING_METRES = 300;

const nameOf = ({ display_name: name }: Place) => name.trim().toLowerCase();

const isSameHostel = (first: Place, second: Place) =>
  nameOf(first) === nameOf(second) && metresBetween(first.location, second.location) < SAME_BUILDING_METRES;

/** Some halls are mapped twice, a few steps apart. The nearest one stays. */
const withoutRepeats = (hostels: Place[]) =>
  hostels.filter((hostel, index) => !hostels.slice(0, index).some((earlier) => isSameHostel(earlier, hostel)));

const requestFor = (near: string) => ({
  path: `/v1/student-hostels?near=${near}&radius=${FARTHEST}&limit=${LIMIT}`,
  code: sdkCode(
    'const { data } = await placesgh.studentHostels({',
    `  near: '${near}',`,
    `  radius: ${FARTHEST},`,
    `  limit: ${LIMIT},`,
    '});',
    '',
    'for (const hostel of data) {',
    '  console.log(hostel.name, hostel.distance_m, hostel.directions_url);',
    '}',
  ),
});

const wantsDrawnMap = () => new URLSearchParams(location.search).get('map') === 'drawn';

function contactLink({ text, href, label }: ReturnType<typeof contactsOf>[number]) {
  const link = document.createElement('a');
  link.href = href;
  link.textContent = text;
  link.setAttribute('aria-label', label);
  if (href.startsWith('http')) Object.assign(link, { target: '_blank', rel: 'noopener' });

  return link;
}

const countOf = (found: Place[]) => `${found.length} ${found.length === 1 ? 'hostel or hall' : 'hostels and halls'} mapped`;

export function setUpHostels(root: HTMLElement) {
  const bar = setUpRequestBar(root);
  const picker = one<HTMLSelectElement>(root, '[data-campus]');
  const ranges = all(root, '[data-range]');
  const list = one(root, '[data-results]');
  const summary = one(root, '[data-summary]');
  const empty = one(root, '[data-empty]');
  const search = latestOnly(getPlaces);
  let campus = CAMPUSES[0]!;
  let hostels: Place[] = [];
  let range = FARTHEST;
  let hasLoaded = false;
  let visited: string | undefined;
  let map: HostelMap | undefined;
  const latestWalk = latestOnly((hostel: Place) => findWalk(campus, hostel.location));

  const within = (metres: number) => hostels.filter(({ distance_m: distance }) => distance! <= metres);

  function summaryOf(found: Place[]) {
    if (!hostels.length) return `No hostels mapped near ${campus.name} yet`;

    return found.length ? countOf(found) : 'None this close. Try a wider distance.';
  }

  function pick(id: string | undefined) {
    for (const row of all(list, '[data-id]')) row.toggleAttribute('data-picked', row.dataset.id === id);
    map?.pick(id);
  }

  function scrollToRow(id: string) {
    const row = one(list, `[data-id="${id}"]`);
    list.scrollTo({ top: row.offsetTop - list.clientHeight / 3, behavior: 'smooth' });
  }

  async function visit(id: string) {
    const hostel = hostels.find((place) => place.id === id)!;
    visited = id;
    pick(id);

    const walk = await latestWalk(hostel);
    if (!walk || visited !== id) return;

    for (const minutes of all(list, '[data-walk]')) minutes.textContent = '';
    one(list, `[data-id="${id}"] [data-walk]`).textContent = `About ${walk.minutes} min walk`;
    map?.showWalk(walk.line);
  }

  function visitFromMap(id: string) {
    visit(id);
    scrollToRow(id);
  }

  function rowFor(hostel: Place) {
    const row = cloneTemplate(root, '[data-row]');

    row.dataset.id = hostel.id;
    one(row, '[data-name]').textContent = hostel.display_name;
    one(row, '[data-nickname]').textContent = nicknameOf(hostel) ?? '';
    one(row, '[data-whereabouts]').textContent = whereabouts(campus, hostel);
    one(row, '[data-address]').textContent = hostel.digital_address ?? '';
    one(row, '[data-comforts]').textContent = comforts(hostel);
    one(row, '[data-contacts]').replaceChildren(...contactsOf(hostel).map(contactLink));

    const directions = one<HTMLAnchorElement>(row, '[data-directions]');
    directions.href = hostel.directions_url;
    directions.setAttribute('aria-label', `Directions to ${hostel.display_name}`);

    row.addEventListener('pointerenter', () => pick(hostel.id));
    row.addEventListener('focusin', () => pick(hostel.id));
    one(row, '[data-visit]').addEventListener('click', () => visit(hostel.id));

    return row;
  }

  function showRange(metres: number) {
    range = metres;
    visited = undefined;
    const found = within(range);

    pressOnly(
      ranges,
      ranges.find(({ dataset }) => Number(dataset.range) === range),
    );
    summary.textContent = summaryOf(found);
    list.replaceChildren(...found.map(rowFor));
    list.scrollTop = 0;
    map?.showWalk([]);
    map?.showRange(range);
    pick(found[0]?.id);
  }

  const usefulRange = () =>
    ranges.map(({ dataset }) => Number(dataset.range)).find((metres) => within(metres).length >= Math.min(ENOUGH, hostels.length));

  function showCampus(found: Place[]) {
    hostels = withoutRepeats(found);
    hasLoaded = true;
    empty.hidden = hostels.length > 0;
    map?.showHostels(hostels);
    showRange(usefulRange() ?? FARTHEST);
  }

  async function load() {
    campus = CAMPUSES.find(({ id }) => id === picker.value) ?? CAMPUSES[0]!;
    one(root, '[data-campus-word]').textContent = campus.name;
    map?.showCampus(campus);

    const { path, code } = requestFor(pointText(campus));
    showRequest(bar, { paths: [path], code });

    try {
      const page = await search(path);
      if (page) showCampus(page.data);
    } catch {
      showCampus([]);
      empty.hidden = true;
      summary.textContent = UNREACHABLE;
    }
  }

  async function createMap(): Promise<HostelMap> {
    const options = { root, onHover: pick, onSelect: visitFromMap };

    if (!wantsDrawnMap()) {
      const scene = await createCampusScene(options).catch(() => undefined);
      if (scene) return scene;
    }
    root.toggleAttribute('data-drawn', true);

    return createDrawnMap(options);
  }

  async function loadMap() {
    map = await createMap();
    map.showCampus(campus);
    map.showHostels(hostels);
    if (hasLoaded) map.showRange(range);
    pick(list.querySelector<HTMLElement>('[data-picked]')?.dataset.id);
  }

  list.addEventListener('pointerleave', () => visited && pick(visited));
  picker.addEventListener('change', load);
  for (const button of ranges) button.addEventListener('click', () => showRange(Number(button.dataset.range)));

  whenNear(root, () => {
    load();
    loadMap();
  });
}
