import { defineSource } from '../define-source';
import { withoutRepeats } from './osm-everyday';
import { type OsmPlace, type Tags, toOsmRecords } from './osm-records';
import { overpassGhana, pickTags } from './overpass';

const groups: Record<string, Record<string, string>> = {
  amenity: {
    restaurant: 'food.restaurant',
    fast_food: 'food.fast_food',
    cafe: 'food.cafe',
    food_court: 'food.food_court',
    drinking_water: 'civic.water_point',
    water_point: 'civic.water_point',
    water_refill: 'civic.water_point',
    recycling: 'civic.recycling',
    waste_disposal: 'civic.waste_collection',
    waste_transfer_station: 'civic.waste_collection',
  },
  leisure: { pitch: 'sports.pitch', fitness_centre: 'sports.gym', sports_centre: 'sports.centre', stadium: 'sports.stadium' },
  man_made: { water_well: 'civic.water_well', water_tap: 'civic.water_point' },
};

const selectors = Object.entries(groups)
  .map(([key, types]) => `nwr["${key}"~"^(${Object.keys(types).join('|')})$"]["name"](area.gh);`)
  .join('\n');

const PLACEHOLDER_NAME = /^(yes|no|none|unknown|unnamed)$/i;

const NATURAL_WATER = /\b(streams?|rivers?|river\s?water|lagoons?|lakes?|ponds?|dams?)\b/i;

const WATER_CATEGORIES = new Set(['civic.water_point', 'civic.water_well']);

const attributes = [
  'access',
  'operator',
  'brand',
  'fee',
  'charge',
  'cuisine',
  'takeaway',
  'outdoor_seating',
  'sport',
  'surface',
  'lit',
  'capacity',
  'pump',
  'drinking_water',
  'waste',
  'recycling_type',
];

const isOpenWater = (category: string, name: string) => WATER_CATEGORIES.has(category) && NATURAL_WATER.test(name);

export function describeService(tags: Tags): OsmPlace | null {
  const name = tags.name?.trim();
  if (!name || name.length < 2 || PLACEHOLDER_NAME.test(name)) return null;
  if (/^(private|no|staff|students|permit|restricted)$/i.test(tags.access ?? '')) return null;
  if (tags.disused === 'yes' || tags.abandoned === 'yes' || tags.construction === 'yes') return null;
  if (tags.tourism || tags.healthcare || tags.shop || tags.emergency || tags.public_transport || tags.highway) return null;
  if (tags.amenity && !Object.hasOwn(groups.amenity!, tags.amenity)) return null;

  for (const [key, types] of Object.entries(groups)) {
    const value = tags[key];
    if (!value || !Object.hasOwn(types, value)) continue;
    const base = types[value]!;
    if (isOpenWater(base, name)) return null;
    const category = base.startsWith('food.') && /\bchop[ -]?bar\b/i.test(name) ? 'food.chop_bar' : base;
    return { name, category, attributes: pickTags(tags, attributes) };
  }
  return null;
}

export default defineSource({
  id: 'osm',
  name: 'osm-community-services',
  description: 'Named eateries, sports facilities, water and waste services in Ghana from OpenStreetMap',
  license: 'ODbL-1.0',
  baseConfidence: 0.5,
  holdBackWithin: 30,
  fetch: async () => withoutRepeats(toOsmRecords(await overpassGhana(selectors), describeService)),
});
