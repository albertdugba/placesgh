import type { Tags } from '../sources/osm-records';
import type { StationCategory } from './types';

const OTHER_STATION =
  /\b(police|filling|fuel|fire|goil|shell|total|petrol|railway|train|polling|power|pump|radio|tv|toll|weigh\w*)\b/i;
const STATION_NAME = /\b(station|lorry park|terminal)\b/i;
const LORRY_PARK_NAME = /\b(lorry (station|park|terminal)|tro.?tro|car station|transport yard|bus (station|terminal))\b/i;
const BUS_COMPANY = /\b(stc|v\.?i\.?p|vvip|o\.?\s?a|metro ?mass|mmt|2m express|intercity|francol|jeoun|ayalolo)\b/i;
const TAXI = /\btaxis?\b/i;
const OTHER_KINDS = ['police', 'fuel', 'marketplace', 'fire_station'];

const isInactive = (tags: Tags) => tags.disused === 'yes' || tags.abandoned === 'yes' || tags.construction === 'yes';

const isOtherTransport = (tags: Tags) => Boolean(tags.type || tags.railway || tags.ferry);

function isNamedStation(tags: Tags): boolean {
  const name = tags.name ?? '';

  if (OTHER_STATION.test(name) || OTHER_KINDS.includes(tags.amenity ?? '')) return false;
  if (tags.highway) return tags.highway === 'bus_stop' && STATION_NAME.test(name);

  return LORRY_PARK_NAME.test(name);
}

const isStation = (tags: Tags) => tags.amenity === 'bus_station' || tags.amenity === 'taxi' || isNamedStation(tags);

function categoryOf(tags: Tags): StationCategory {
  const name = tags.name ?? '';

  if (BUS_COMPANY.test(`${name} ${tags.operator ?? ''}`)) return 'transport.coach_terminal';
  if (tags.amenity === 'taxi' || TAXI.test(name)) return 'transport.taxi_rank';

  return 'transport.lorry_station';
}

export function classifyStation(tags: Tags): StationCategory | null {
  if (isInactive(tags) || isOtherTransport(tags) || !isStation(tags)) return null;

  return categoryOf(tags);
}
