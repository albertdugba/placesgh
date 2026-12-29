import { defineSource, type SourceRecord } from '../define-source';
import { metresBetween } from '../geo';
import { normalizeName } from '../match';
import { classifyEveryday } from './classify-everyday';
import { type OsmPlace, type Tags, toOsmRecords } from './osm-records';
import { overpassGhana, pickTags } from './overpass';

const KEPT_TAGS = [
  'operator',
  'internet_access',
  'internet_access:fee',
  'air_conditioning',
  'capacity',
  'rooms',
  'surface',
  'access',
  'fee',
  'charge',
] as const;

const MIN_NAME_LENGTH = 2;

const BASE_CONFIDENCE = 0.5;

const HOLD_BACK_WITHIN_M = 30;

const QUERY = `
      nwr["amenity"~"^(music_school|language_school|training|community_centre|social_centre|arts_centre|theatre|cinema)$"]["name"](area.gh);
      nwr["tourism"="hostel"]["name"](area.gh);
      nwr["leisure"~"^(park|garden|playground)$"]["name"](area.gh);
    `;

export function describeEveryday(tags: Tags): OsmPlace | null {
  const name = tags.name?.trim();
  if (!name || name.length < MIN_NAME_LENGTH) return null;

  const category = classifyEveryday(tags, name);
  if (!category) return null;

  return { name, category, attributes: pickTags(tags, KEPT_TAGS) };
}

const SAME_PLACE_WITHIN_M = 150;

const familyOf = (record: SourceRecord) => record.category.split('.')[0];

function isSamePlace(a: SourceRecord, b: SourceRecord): boolean {
  return (
    familyOf(a) === familyOf(b) &&
    normalizeName(a.name) === normalizeName(b.name) &&
    metresBetween(a.location, b.location) <= SAME_PLACE_WITHIN_M
  );
}

const detailCount = (record: SourceRecord) => Object.keys(record.raw as Tags).length;

/** Mappers often draw a place twice, as a point and as an outline; the more detailed one is kept. */
export function withoutRepeats(records: SourceRecord[]): SourceRecord[] {
  const kept: SourceRecord[] = [];

  for (const record of [...records].sort((a, b) => detailCount(b) - detailCount(a))) {
    if (!kept.some((other) => isSamePlace(other, record))) kept.push(record);
  }

  return kept;
}

export default defineSource({
  id: 'osm',
  name: 'osm-everyday',
  description: 'Student hostels, parks, community centres, culture and training in Ghana from OpenStreetMap',
  license: 'ODbL-1.0',
  baseConfidence: BASE_CONFIDENCE,
  holdBackWithin: HOLD_BACK_WITHIN_M,
  fetch: async () => withoutRepeats(toOsmRecords(await overpassGhana(QUERY), describeEveryday)),
});
