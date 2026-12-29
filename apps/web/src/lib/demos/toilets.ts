import { currentPosition, latestOnly, type Place, type Point, parsePoint, UNREACHABLE } from './api';
import { all, one, pressOnly, whenNear } from './dom';
import { bearing } from './geo';
import { sdkCode, setUpRequestBar, showRequest } from './request-bar';
import { toiletFacts } from './toilet-facts';
import { createScene, type Scene } from './toilet-scene';
import { findToilets, isInGhana, NEARBY, toiletsCode, toiletsPath } from './toilet-search';
import { findWalk, pointAt, stepAt, type Walk } from './walk';

type Phase = 'loading' | 'choosing' | 'ready' | 'far' | 'walking' | 'arrived';

type Start = { point: Point; button?: HTMLElement; outside: string };

type State = {
  from: Point;
  places: Place[];
  selected: number;
  walk?: Walk;
  scene?: Scene;
  phase: Phase;
  along: number;
  frame: number;
};

const WALKABLE_METRES = 3500;
const LOOK_AHEAD_METRES = 22;
const APPROACH_MS = 1700;
const MS_PER_METRE = 34;
const TURN_SPEED = 0.06;

const BUTTON: Record<Phase, string> = {
  loading: 'Finding the way',
  choosing: 'Finding the way',
  far: 'Too far to walk',
  ready: 'Walk me there',
  walking: 'Stop',
  arrived: 'Walk it again',
};

const turnBetween = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

const roundedMetres = (metres: number) => `${Math.round(metres / 5) * 5} m`;

const kilometres = (metres: number) => `${(metres / 1000).toFixed(metres < 10_000 ? 1 : 0)} km`;

const durationFor = ({ metres }: Walk) => Math.min(20_000, Math.max(8000, metres * MS_PER_METRE));

export function setUpToilets(root: HTMLElement) {
  const bar = setUpRequestBar(root);
  const spots = all(root, '[data-spot]');
  const locate = one<HTMLButtonElement>(root, '[data-locate]');
  const go = one<HTMLButtonElement>(root, '[data-go]');
  const pick = one<HTMLButtonElement>(root, '[data-pick]');
  const choices = [...spots, locate, pick];
  const checkStart = latestOnly(isInGhana);
  const status = one(root, '[data-status]');
  const big = one(root, '[data-big]');
  const line = one(root, '[data-line]');
  const arrow = one(root, '[data-arrow]');
  const getLatest = latestOnly(findToilets);
  const getWalk = latestOnly(({ from, to }: { from: Point; to: Point }) => findWalk(from, to));
  const state: State = { from: parsePoint(spots[0]!.dataset.spot!), places: [], selected: 0, phase: 'loading', along: 0, frame: 0 };

  function enter(phase: Phase) {
    state.phase = phase;
    root.dataset.phase = phase;
    go.textContent = BUTTON[phase];
    go.disabled = phase === 'loading';
  }

  function aimArrow() {
    const { walk, scene, along, phase } = state;
    if (!walk || !scene) return;

    const here = pointAt(walk, along);
    const there = phase === 'walking' ? pointAt(walk, along + LOOK_AHEAD_METRES * 2) : walk.line.at(-1)!;
    if (phase !== 'arrived') arrow.style.rotate = `${bearing(here, there) - scene.bearing()}deg`;
  }

  function showDistance(walk: Walk) {
    big.textContent = kilometres(walk.metres);
    line.textContent = state.selected === 0 ? 'to the nearest one we know of' : 'away';
  }

  function showSummary(walk: Walk) {
    big.textContent = `${walk.minutes} min`;
    line.textContent = `${walk.metres < 1000 ? roundedMetres(walk.metres) : kilometres(walk.metres)} on foot`;
  }

  function stopWalking() {
    cancelAnimationFrame(state.frame);
    clearTimeout(state.frame);
  }

  function arrive() {
    enter('arrived');
    big.textContent = 'Made it.';
    line.textContent = 'Relief, courtesy of open data.';
    arrow.style.rotate = '180deg';
  }

  function showProgress(walk: Walk) {
    big.textContent = roundedMetres(walk.metres - state.along);
    const { instruction } = stepAt(walk, state.along);
    if (line.textContent !== instruction) line.textContent = instruction;
  }

  function walkFrom(walk: Walk, scene: Scene) {
    const duration = durationFor(walk);
    const started = performance.now();
    let heading = bearing(walk.line[0]!, pointAt(walk, LOOK_AHEAD_METRES));

    function frame(now: number) {
      const share = Math.min(1, Math.max(0, now - started) / duration);
      state.along = share * walk.metres;

      const here = pointAt(walk, state.along);
      const ahead = pointAt(walk, state.along + LOOK_AHEAD_METRES);
      if (share < 0.97) heading += turnBetween(heading, bearing(here, ahead)) * TURN_SPEED;

      scene.follow(here, heading, share);
      showProgress(walk);

      if (share < 1) state.frame = requestAnimationFrame(frame);
      else arrive();
    }

    state.frame = requestAnimationFrame(frame);
  }

  function startWalking() {
    const { walk, scene } = state;
    if (!walk || !scene) return;

    enter('walking');
    state.along = 0;
    showProgress(walk);

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      state.along = walk.metres;
      arrive();
      return;
    }

    scene.approach(walk.line[0]!, bearing(walk.line[0]!, pointAt(walk, LOOK_AHEAD_METRES)));
    state.frame = window.setTimeout(() => walkFrom(walk, scene), APPROACH_MS);
  }

  function rest() {
    stopWalking();
    if (!state.walk) return;

    state.along = 0;
    const isFar = state.walk.metres > WALKABLE_METRES;
    enter(isFar ? 'far' : 'ready');
    if (isFar) showDistance(state.walk);
    else showSummary(state.walk);
    state.scene?.showWalk(state.walk);
  }

  async function select(index: number) {
    stopWalking();
    const place = state.places[index]!;
    const { from } = state;
    state.selected = index;

    one(root, '[data-name]').textContent = place.display_name;
    one(root, '[data-details]').textContent = place.address ?? '';
    one(root, '[data-facts]').textContent = toiletFacts(place.attributes as Record<string, unknown>).join(' · ');
    one<HTMLAnchorElement>(root, '[data-directions]').href = place.directions_url;
    state.scene?.select(index);

    const walk = await getWalk({ from: state.from, to: place.location });
    if (!walk || state.from !== from || state.phase === 'choosing') return;
    state.walk = walk;
    rest();
  }

  function render(places: Place[]) {
    state.places = places;
    state.scene?.showPlaces(state.places);
    root.toggleAttribute('data-empty', !state.places.length);
    status.textContent = state.places.length ? '' : 'No public toilets are mapped within 50 km of here yet. Try another spot.';

    if (state.places.length) {
      select(0);
    } else {
      state.walk = undefined;
      state.scene?.showOnly(state.from);
    }
  }

  async function load() {
    const { from } = state;
    stopWalking();
    enter('loading');
    showRequest(bar, { paths: [toiletsPath(from, NEARBY)], code: sdkCode(...toiletsCode(from, NEARBY)) });

    try {
      const found = await getLatest(from);
      if (!found || state.from !== from || state.phase === 'choosing') return;
      showRequest(bar, { paths: [toiletsPath(from, found.radius)], code: sdkCode(...toiletsCode(from, found.radius)) });
      render(found.places);
    } catch {
      if (state.phase === 'choosing') return;
      render([]);
      status.textContent = UNREACHABLE;
    }
  }

  function begin(point: Point, button?: HTMLElement) {
    pressOnly(choices, button);
    state.from = point;

    return load();
  }

  async function beginInGhana({ point, button, outside }: Start) {
    const { from, phase } = state;

    try {
      const inGhana = await checkStart(point);
      if (inGhana === null || state.from !== from || (state.phase === 'choosing') !== (phase === 'choosing')) return;
      if (inGhana) await begin(point, button);
      else status.textContent = outside;
    } catch {
      status.textContent = UNREACHABLE;
    }
  }

  function startAt(point: Point) {
    if (state.phase === 'walking') return;

    return beginInGhana({ point, outside: "That's outside Ghana. Tap somewhere inside it." });
  }

  function choose() {
    if (!state.scene) return;

    stopWalking();
    pressOnly(choices, pick);
    enter('choosing');
    root.toggleAttribute('data-empty', true);
    status.textContent = 'Tap where you are.';
    state.scene.showGhana();
  }

  async function searchNearMe() {
    locate.disabled = true;

    try {
      const point = await currentPosition();
      await beginInGhana({ point, button: locate, outside: 'You seem to be outside Ghana. Pick a spot instead.' });
    } catch {
      status.textContent = "We couldn't get your location. Pick a spot instead.";
    } finally {
      locate.disabled = false;
    }
  }

  async function start() {
    await load();

    try {
      state.scene = await createScene({ root, onSelect: select, onPick: startAt, onMove: aimArrow });
      root.toggleAttribute('data-map-ready', true);
      state.scene.showPlaces(state.places);
      state.scene.select(state.selected);
      if (!state.places.length) state.scene.showOnly(state.from);
      if (state.walk) state.scene.showWalk(state.walk);
    } catch {
      root.toggleAttribute('data-no-map', true);
    }
  }

  for (const spot of spots) {
    spot.addEventListener('click', () => begin(parsePoint(spot.dataset.spot!), spot));
  }

  go.addEventListener('click', () => (state.phase === 'walking' ? rest() : startWalking()));
  locate.addEventListener('click', searchNearMe);
  pick.addEventListener('click', choose);

  whenNear(root, start);
}
