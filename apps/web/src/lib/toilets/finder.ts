import { currentPosition, latestOnly, type Point, UNREACHABLE } from '../demos/api';
import { all, cloneTemplate, one } from '../demos/dom';
import { isInGhana } from '../demos/toilet-search';
import { findWalk, stepAt, type Walk } from '../demos/walk';
import { APPROACH_MS, firstHeading, playWalk, readableDistance, WALKABLE_METRES } from '../demos/walk-player';
import type { Address, Spot } from './address-search';
import { showDetails } from './details';
import { createFinderMap, type FinderMap } from './finder-map';
import { setUpAddToilet, setUpReport } from './forms';
import { setUpSearch } from './search';
import {
  directionsTo,
  factsOf,
  loadToilets,
  matching,
  type Nearby,
  nearest,
  type Toilet,
  type Town,
  townsIn,
  USE_NAMES,
  type Want,
} from './toilets';

type View = 'start' | 'region' | 'near' | 'toilet' | 'add';

type Phase = 'resting' | 'walking' | 'arrived';

type Start = { point: Point; title: string; from: string; note?: string };

type Region = { id: string; name: string };

type State = {
  toilets: Toilet[];
  wants: Want[];
  start?: Start;
  region?: Region;
  toilet?: Toilet;
  walk?: Walk;
  timer: number;
  halt?: () => void;
};

const COPIED_FOR_MS = 1600;
const FAR_METRES = 3000;

const startAt = ({ area, full }: Address, { point, isExact }: Spot): Start => ({
  point,
  title: `Near ${full ?? area}`,
  from: isExact ? `from ${full}` : `from the middle of ${area}`,
  ...(!isExact && { note: `This starts from the middle of ${area}. Drag the dot to the right spot.` }),
});

const HERE = { title: 'Near you', from: 'from you' };

export async function setUpFinder(root: HTMLElement) {
  const board = one(root, '[data-board]');
  const locate = one<HTMLButtonElement>(root, '[data-locate]');
  const go = one<HTMLButtonElement>(root, '[data-go]');
  const fromMe = one<HTMLButtonElement>(root, '[data-from-me]');
  const share = one<HTMLButtonElement>(root, '[data-share]');
  const toiletStatus = one(root, '[data-toilet-status]');
  const startStatus = one(root, '[data-start-status]');
  const getWalk = latestOnly(({ from, to }: { from: Point; to: Point }) => findWalk(from, to));
  const state: State = { toilets: [], wants: [], timer: 0 };
  let map: FinderMap | undefined;

  const shown = () => matching(state.toilets, state.wants);

  function show(view: View) {
    root.dataset.view = view;
    for (const panel of all(root, '[data-panel]')) panel.hidden = panel.dataset.panel !== view;
    board.scrollTop = 0;
  }

  function enter(phase: Phase) {
    root.dataset.phase = phase;
    go.textContent = { resting: 'Walk me there', walking: 'Stop', arrived: 'Walk it again' }[phase];
  }

  function stopWalking() {
    clearTimeout(state.timer);
    state.halt?.();
    enter('resting');
  }

  function forgetToilet() {
    stopWalking();
    state.toilet = undefined;
    state.walk = undefined;
    map?.select(undefined);
    if (location.hash) history.pushState(null, '', location.pathname);
  }

  function clearWants() {
    if (!state.wants.length) return;

    state.wants = [];
    for (const button of all(root, '[data-want]')) button.setAttribute('aria-pressed', 'false');
    map?.showToilets(state.toilets);
  }

  function showStart() {
    forgetToilet();
    clearWants();
    state.start = undefined;
    state.region = undefined;
    show('start');
    map?.showStart(undefined);
    map?.showGhana();
  }

  function townRow({ name, count, middle }: Town) {
    const row = cloneTemplate(root, '[data-place-row]');
    one(row, '[data-title]').textContent = name;
    one(row, '[data-side]').textContent = String(count);
    one(row, 'button').addEventListener('click', () =>
      startFrom({ point: middle, title: `In ${name}`, from: `from the middle of ${name}` }),
    );

    return row;
  }

  function showRegion(region: Region) {
    forgetToilet();
    clearWants();
    state.start = undefined;
    state.region = region;
    show('region');
    one(root, '[data-region-name]').textContent = region.name;
    one(root, '[data-towns]').replaceChildren(...townsIn(state.toilets, region.id).map(townRow));
    map?.showStart(undefined);
    map?.frame(state.toilets.filter((toilet) => toilet.region === region.id));
  }

  function toiletRow({ toilet, metres, heading }: Nearby) {
    const row = cloneTemplate(root, '[data-toilet-row]');
    const isElsewhere = toilet.town !== toilet.area && state.start?.title !== `In ${toilet.town}`;
    const details = [
      toilet.name,
      isElsewhere && toilet.town,
      toilet.use !== 'public' && USE_NAMES[toilet.use],
      ...factsOf(toilet, new Date()),
    ];
    one(row, '[data-title]').textContent = toilet.area;
    one(row, '[data-side]').textContent = readableDistance(metres);
    one(row, '[data-more]').textContent = details.filter(Boolean).join(' · ');
    one(row, '[data-arrow]').style.setProperty('--to', `${heading}deg`);
    one(row, 'button').addEventListener('click', () => open(toilet.id));

    return row;
  }

  function nearStatus([closest]: Nearby[]) {
    if (!closest)
      return state.wants.length ? 'None within 50 km marked with that. Most have no details yet.' : 'None mapped within 50 km yet.';
    if (closest.metres > FAR_METRES) return 'Nothing close by on our map yet. These are the nearest.';

    return state.wants.length ? 'Only the ones someone has marked. Most have no details yet.' : '';
  }

  function listNearby(start: Start) {
    const found = nearest(shown(), start.point);
    one(root, '[data-near-name]').textContent = start.title;
    one(root, '[data-near]').replaceChildren(...found.map(toiletRow));
    one(root, '[data-near-status]').textContent = [start.note, nearStatus(found)].filter(Boolean).join(' ');

    return found;
  }

  function showNearby(start: Start) {
    forgetToilet();
    show('near');
    map?.showStart(start.point);
    const found = listNearby(start);
    map?.frame([start.point, ...found.slice(0, 5).map(({ toilet }) => toilet)]);
  }

  function startFrom(start: Start) {
    clearWants();
    state.start = start;
    showNearby(start);
  }

  function goBack() {
    if (state.toilet && state.start) return showNearby(state.start);
    if (state.region && root.dataset.view !== 'region') return showRegion(state.region);

    return showStart();
  }

  function say(big: string, line: string) {
    one(root, '[data-big]').textContent = big;
    const element = one(root, '[data-line]');
    if (element.textContent !== line) element.textContent = line;
  }

  function describe(toilet: Toilet) {
    showDetails(root, toilet, new Date());
    one(root, '[data-toilet-name]').textContent =
      toilet.name ?? `${toilet.use === 'public' ? 'Public toilet' : 'Toilet'}, ${toilet.area}`;
    one(root, '[data-use]').textContent = USE_NAMES[toilet.use];
    one(root, '[data-code]').textContent = toilet.code ?? '';
    one(root, '[data-code-row]').hidden = !toilet.code;
    one<HTMLAnchorElement>(root, '[data-directions]').href = directionsTo(toilet);
  }

  function showSummary(walk: Walk, from: string) {
    const distance = readableDistance(walk.metres);
    if (walk.metres > WALKABLE_METRES) return say(distance, `${from}. Too far to walk.`);

    return say(`${walk.minutes} min`, `${distance} on foot ${from}`);
  }

  async function findTheWay(toilet: Toilet, { point, from }: Start) {
    say('…', 'Finding the way');
    const walk = await getWalk({ from: point, to: toilet });
    if (!walk || state.toilet !== toilet) return;

    state.walk = walk;
    go.hidden = walk.metres > WALKABLE_METRES;
    showSummary(walk, from);
    map?.showWalk(walk);
  }

  function showToilet(toilet: Toilet) {
    stopWalking();
    state.toilet = toilet;
    state.walk = undefined;
    go.hidden = true;
    fromMe.hidden = !!state.start;
    toiletStatus.textContent = '';
    show('toilet');
    describe(toilet);
    report.reset(toilet.id);
    map?.select(toilet);
    if (state.start) return findTheWay(toilet, state.start);

    say(toilet.area, toilet.town === toilet.area ? '' : toilet.town);
    map?.goTo(toilet);
  }

  function open(id: string) {
    if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`);
    followHash();
  }

  function followHash() {
    const toilet = state.toilets.find(({ id }) => id === location.hash.slice(1));
    if (toilet) showToilet(toilet);
    else if (state.toilet) goBack();
  }

  function arrive() {
    enter('arrived');
    say('Made it.', 'Relief, courtesy of open data.');
  }

  function walkAlong(walk: Walk) {
    state.halt = playWalk({
      walk,
      onMove({ here, heading, share, along }) {
        map?.follow(here, heading, share);
        say(readableDistance(walk.metres - along), stepAt(walk, along).instruction);
      },
      onArrive: arrive,
    });
  }

  function walkThere() {
    const { walk, start } = state;
    if (!walk || !start) return;
    if (root.dataset.phase === 'walking') {
      stopWalking();
      showSummary(walk, start.from);
      map?.showWalk(walk);
      return;
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return arrive();

    enter('walking');
    say(readableDistance(walk.metres), stepAt(walk, 0).instruction);
    map?.approach(walk.line[0]!, firstHeading(walk));
    state.timer = window.setTimeout(() => walkAlong(walk), APPROACH_MS);
  }

  function beginHere(point: Point) {
    state.start = { point, ...HERE };
    map?.showStart(point);
    if (state.toilet) return showToilet(state.toilet);

    return showNearby(state.start);
  }

  async function findMe(button: HTMLButtonElement, status: HTMLElement) {
    const instead = state.toilet ? '' : ' Pick a town instead.';
    button.disabled = true;
    status.textContent = '';

    try {
      const point = await currentPosition();
      if (await isInGhana(point)) beginHere(point);
      else status.textContent = `You're outside Ghana right now.${instead}`;
    } catch (error) {
      status.textContent = error instanceof Error ? UNREACHABLE : `We couldn't get your location.${instead}`;
    } finally {
      button.disabled = false;
    }
  }

  function moveStart(point: Point) {
    stopWalking();
    state.start = { point, title: 'Near the dot', from: 'from the dot' };
    if (state.toilet) findTheWay(state.toilet, state.start);
    else showNearby(state.start);
  }

  function toggleWant(button: HTMLElement) {
    const pressed = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(pressed));
    state.wants = all(root, '[data-want][aria-pressed="true"]').map(({ dataset }) => dataset.want as Want);
    map?.showToilets(shown());
    if (state.start) listNearby(state.start);
  }

  async function shareToilet() {
    const url = location.href;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ url }).catch(() => {});

    try {
      await navigator.clipboard.writeText(url);
      share.textContent = 'Link copied';
    } catch {
      share.textContent = 'Copy failed';
    }
    setTimeout(() => {
      share.textContent = 'Share';
    }, COPIED_FOR_MS);
  }

  function showMapState() {
    if (state.toilet) return showToilet(state.toilet);
    if (state.start) return showNearby(state.start);
    if (state.region) return showRegion(state.region);

    return map?.showGhana();
  }

  const report = setUpReport(root);

  setUpSearch({
    root,
    toilets: () => state.toilets,
    onChooseTown: (name, point) => startFrom({ point, title: `In ${name}`, from: `from the middle of ${name}` }),
    onChooseAddress: (address, spot) => startFrom(startAt(address, spot)),
    onOpenToilet: open,
  });

  for (const button of all(root, '[data-region]')) {
    button.addEventListener('click', () => showRegion({ id: button.dataset.region!, name: button.dataset.name! }));
  }
  for (const button of all(root, '[data-back]')) button.addEventListener('click', goBack);
  for (const button of all(root, '[data-want]')) button.addEventListener('click', () => toggleWant(button));
  locate.addEventListener('click', () => findMe(locate, startStatus));
  fromMe.addEventListener('click', () => findMe(fromMe, toiletStatus));
  go.addEventListener('click', walkThere);
  share.addEventListener('click', shareToilet);
  addEventListener('popstate', followHash);

  state.toilets = await loadToilets();
  followHash();

  try {
    map = await createFinderMap({
      root,
      toilets: shown(),
      onSelect: (id) => root.dataset.view !== 'add' && open(id),
      onMoveStart: moveStart,
      onTurn: (bearing) => board.style.setProperty('--turn', `${bearing}deg`),
    });
    setUpAddToilet({ root, map, onOpen: () => show('add'), onClose: showStart });
    root.toggleAttribute('data-map-ready', true);
    showMapState();
  } catch {
    root.toggleAttribute('data-no-map', true);
  }
}
