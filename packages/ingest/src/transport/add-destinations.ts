import { metresBetween } from '../geo';
import { placeWords } from './join-stations';
import type { Destination, Route, Station, StationWithDestinations } from './types';

const SAME_SPOT_M = 100;
const SAME_NAME_M = 150;

type LoadingStation = { station: Station; routes: Route[] };

const sharesWord = (a: string | undefined, b: string) => placeWords(a).some((word) => placeWords(b).includes(word));

const distanceTo = (route: Route, station: Station) => metresBetween(route.start.location, station.location);

function loadsAt(route: Route, station: Station): boolean {
  if (station.category === 'transport.coach_terminal') return false;

  return distanceTo(route, station) <= (sharesWord(station.name, route.from) ? SAME_NAME_M : SAME_SPOT_M);
}

function findStation(route: Route, stations: LoadingStation[]): LoadingStation | undefined {
  const isOtherName = ({ station: { name } }: LoadingStation) => Number(Boolean(name) && !sharesWord(name, route.from));

  return stations
    .filter(({ station }) => loadsAt(route, station))
    .sort((a, b) => isOtherName(a) - isOtherName(b) || distanceTo(route, a.station) - distanceTo(route, b.station))[0];
}

function byBusiestStart(routes: Route[]): Route[] {
  const routesFrom = Map.groupBy(routes, ({ start }) => start.sourceId);
  const countOf = ({ start }: Route) => routesFrom.get(start.sourceId)!.length;

  return [...routes].sort(
    (a, b) =>
      Number(Boolean(b.start.name)) - Number(Boolean(a.start.name)) ||
      countOf(b) - countOf(a) ||
      a.start.sourceId.localeCompare(b.start.sourceId) ||
      a.to.localeCompare(b.to),
  );
}

function assignRoutes(stations: Station[], routes: Route[]): LoadingStation[] {
  const all: LoadingStation[] = stations.map((station) => ({ station, routes: [] }));

  for (const route of byBusiestStart(routes)) {
    const found = findStation(route, all);

    if (found) found.routes.push(route);
    else all.push({ station: route.start, routes: [route] });
  }

  return all;
}

function commonStart(routes: Route[]): string | undefined {
  const byName = [...Map.groupBy(routes, ({ from }) => from)];

  return byName.sort(([, a], [, b]) => b.length - a.length)[0]?.[0];
}

function stationName({ station, routes }: LoadingStation, allRoutes: Route[]): string | undefined {
  const { name, category } = station;

  if (!name && !routes.length) return undefined;

  const nearby = allRoutes.filter((route) => distanceTo(route, station) <= SAME_SPOT_M);
  const start = commonStart(routes.length ? routes : nearby);

  if (!start || category === 'transport.coach_terminal' || [...routes, ...nearby].some(({ from }) => sharesWord(name, from)))
    return name;

  if (!name) return start;

  return placeWords(name).length ? `${start} (${name})` : `${start} ${name}`;
}

const toDestination = ({ to, ref, minutes, operator }: Route): Destination => ({
  name: to,
  ...(ref ? { route: ref } : {}),
  ...(minutes ? { minutes } : {}),
  ...(operator ? { operator } : {}),
  confirmed_at: null,
});

function toDestinations(routes: Route[], name: string | undefined): Destination[] {
  const byName = new Map(routes.toReversed().map((route) => [route.to, toDestination(route)]));

  return [...byName.values()].filter((destination) => destination.name !== name).sort((a, b) => a.name.localeCompare(b.name));
}

function withDestinations(loading: LoadingStation, allRoutes: Route[]): StationWithDestinations {
  const name = stationName(loading, allRoutes);

  return { ...loading.station, name, destinations: toDestinations(loading.routes, name) };
}

export function addDestinations(stations: Station[], routes: Route[]): StationWithDestinations[] {
  return assignRoutes(stations, routes).map((loading) => withDestinations(loading, routes));
}
