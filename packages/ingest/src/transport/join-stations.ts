import { metresBetween } from '../geo';
import type { Station } from './types';

const SAME_SPOT_M = 60;
const SAME_NAME_M = 200;

const KIND_WORDS = /\b(station|lorry|tro.?tro|main|bus|terminal|park|stop|taxi|rank|car|last)\b|[^a-z0-9]+/g;

export const placeWords = (name = '') => name.toLowerCase().replace(KIND_WORDS, ' ').split(' ').filter(Boolean);

const wordKey = (station: Station) => placeWords(station.name).join(' ');

function isSameStation(a: Station, b: Station): boolean {
  if (a.category !== b.category) return false;

  const distance = metresBetween(a.location, b.location);

  return distance <= SAME_SPOT_M || (distance <= SAME_NAME_M && wordKey(a) === wordKey(b));
}

function rank({ name, tags }: Station): number {
  const mapped = tags.amenity === 'bus_station' || tags.amenity === 'taxi';

  return (name ? 0 : 2) + (mapped ? 0 : 1);
}

const bestFirst = (a: Station, b: Station) => rank(a) - rank(b) || a.sourceId.localeCompare(b.sourceId);

export function joinStations(stations: Station[]): Station[] {
  const kept: Station[] = [];

  for (const station of [...stations].sort(bestFirst)) {
    if (!kept.some((other) => isSameStation(other, station))) kept.push(station);
  }

  return kept;
}
