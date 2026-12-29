import { currentPosition, getPlaces, latestOnly, type Place, type Point, parsePoint, pointText, UNREACHABLE } from './api';
import { all, one, pressOnly, whenNear } from './dom';
import { bearing, isNearGhana } from './geo';
import { sdkCode, setUpRequestBar, showRequest } from './request-bar';
import { createScene, type Scene } from './toilet-scene';
import { findWalk, pointAt, stepAt, type Walk } from './walk';

type Phase = 'loading' | 'ready' | 'walking' | 'arrived';

type State = { from: Point; places: Place[]; walk?: Walk; scene?: Scene; phase: Phase; along: number; frame: number };

const RADIUS = 2000;
const LIMIT = 20;
const LOOK_AHEAD_METRES = 22;
const APPROACH_MS = 1700;
const MS_PER_METRE = 34;
const TURN_SPEED = 0.06;

const NOT_PUBLIC = ['customers', 'private', 'no'];

const BUTTON: Record<Phase, string> = {
  loading: 'Finding the way',
  ready: 'Walk me there',
  walking: 'Stop',
  arrived: 'Walk it again',
};

const pathFor = (from: Point) => `/v1/toilets?near=${pointText(from)}&radius=${RADIUS}&limit=${LIMIT}`;

const codeFor = (from: Point) =>
  sdkCode(
    'const { data } = await placesgh.toilets({',
    `  near: '${pointText(from)}',`,
    `  radius: ${RADIUS},`,
    `  limit: ${LIMIT},`,
    '});',
    '',
    'const [closest] = data;',
    'console.log(closest?.location, closest?.directions_url);',
  );

const isPublic = ({ attributes }: Place) => !NOT_PUBLIC.includes(String((attributes as Record<string, unknown>).access));

const turnBetween = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

const roundedMetres = (metres: number) => `${Math.round(metres / 5) * 5} m`;

const durationFor = ({ metres }: Walk) => Math.min(20_000, Math.max(8000, metres * MS_PER_METRE));

function detailsOf(place: Place) {
  const facts = place.attributes as Record<string, unknown>;
  const cost = { yes: 'Paid', no: 'Free' }[String(facts.fee)];

  return [place.address, cost, facts.wheelchair === 'yes' && 'Wheelchair access'].filter(Boolean).join(' · ');
}

export function setUpToilets(root: HTMLElement) {
  const bar = setUpRequestBar(root);
  const spots = all(root, '[data-spot]');
  const locate = one<HTMLButtonElement>(root, '[data-locate]');
  const go = one<HTMLButtonElement>(root, '[data-go]');
  const status = one(root, '[data-status]');
  const big = one(root, '[data-big]');
  const line = one(root, '[data-line]');
  const arrow = one(root, '[data-arrow]');
  const getLatest = latestOnly(getPlaces);
  const getWalk = latestOnly(({ from, to }: { from: Point; to: Point }) => findWalk(from, to));
  const state: State = { from: parsePoint(spots[0]!.dataset.spot!), places: [], phase: 'loading', along: 0, frame: 0 };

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

  function showSummary(walk: Walk) {
    big.textContent = `${walk.minutes} min`;
    line.textContent = `${roundedMetres(walk.metres)} on foot`;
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
    enter('ready');
    showSummary(state.walk);
    state.scene?.showWalk(state.walk);
  }

  async function select(index: number) {
    stopWalking();
    const place = state.places[index]!;

    one(root, '[data-name]').textContent = place.display_name;
    one(root, '[data-details]').textContent = detailsOf(place);
    one<HTMLAnchorElement>(root, '[data-directions]').href = place.directions_url;
    state.scene?.select(index);

    const walk = await getWalk({ from: state.from, to: place.location });
    if (!walk) return;
    state.walk = walk;
    rest();
  }

  function render(places: Place[]) {
    state.places = places.filter(isPublic);
    state.scene?.showPlaces(state.places);
    root.toggleAttribute('data-empty', !state.places.length);
    status.textContent = state.places.length ? '' : 'No public toilets are mapped within 2 km of here yet.';

    if (state.places.length) {
      select(0);
    } else {
      state.walk = undefined;
      state.scene?.showOnly(state.from);
    }
  }

  async function load() {
    stopWalking();
    showRequest(bar, { paths: [pathFor(state.from)], code: codeFor(state.from) });

    try {
      const page = await getLatest(pathFor(state.from));
      if (page) render(page.data);
    } catch {
      render([]);
      status.textContent = UNREACHABLE;
    }
  }

  async function searchNearMe() {
    locate.disabled = true;

    try {
      const here = await currentPosition();

      if (!isNearGhana(here)) {
        status.textContent = 'You seem to be outside Ghana. Pick a spot instead.';
        return;
      }

      state.from = here;
      pressOnly([...spots, locate], locate);
      await load();
    } catch {
      status.textContent = "We couldn't get your location. Pick a spot instead.";
    } finally {
      locate.disabled = false;
    }
  }

  async function start() {
    await load();

    try {
      state.scene = await createScene({ root, onSelect: select, onMove: aimArrow });
      state.scene.showPlaces(state.places);
      state.scene.select(0);
      if (state.walk) state.scene.showWalk(state.walk);
    } catch {
      root.toggleAttribute('data-no-map', true);
    }
  }

  for (const spot of spots) {
    spot.addEventListener('click', () => {
      pressOnly([...spots, locate], spot);
      state.from = parsePoint(spot.dataset.spot!);
      load();
    });
  }

  go.addEventListener('click', () => (state.phase === 'walking' ? rest() : startWalking()));
  locate.addEventListener('click', searchNearMe);

  whenNear(root, start);
}
