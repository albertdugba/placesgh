import { describe, expect, it } from 'vitest';
import { validate } from '../validate';
import { describeService } from './osm-community-services';
import { type Tags, toOsmRecords } from './osm-records';

describe('community services', () => {
  const cases: [Tags, string][] = [
    [{ amenity: 'restaurant' }, 'food.restaurant'],
    [{ amenity: 'fast_food' }, 'food.fast_food'],
    [{ amenity: 'restaurant', name: 'Ama’s Chop Bar' }, 'food.chop_bar'],
    [{ amenity: 'food_court' }, 'food.food_court'],
    [{ amenity: 'cafe' }, 'food.cafe'],
    [{ leisure: 'pitch' }, 'sports.pitch'],
    [{ leisure: 'fitness_centre' }, 'sports.gym'],
    [{ leisure: 'sports_centre' }, 'sports.centre'],
    [{ leisure: 'stadium' }, 'sports.stadium'],
    [{ man_made: 'water_well' }, 'civic.water_well'],
    [{ amenity: 'water_point' }, 'civic.water_point'],
    [{ amenity: 'recycling' }, 'civic.recycling'],
    [{ amenity: 'waste_disposal' }, 'civic.waste_collection'],
  ];
  it.each(cases)('maps %o to %s', (tags, category) => {
    const [record] = toOsmRecords([{ type: 'node', id: 42, lat: 6, lon: -1, tags: { name: 'Sample', ...tags } }], describeService);
    expect(record?.category).toBe(category);
    expect(validate(record!)).toBeNull();
  });
  it('does not infer potability from a pump', () => {
    expect(describeService({ name: 'Community well', man_made: 'water_well', pump: 'manual' })?.attributes).toEqual({
      pump: 'manual',
    });
  });
  it('skips restricted, unnamed, inactive and out-of-scope features', () => {
    const excluded: Tags[] = [
      { access: 'private' },
      { name: ' ' },
      { disused: 'yes' },
      { amenity: 'fuel' },
      { amenity: 'post_office' },
      { amenity: 'bus_station' },
    ];
    for (const tags of excluded) {
      expect(describeService({ name: 'Example', amenity: 'restaurant', ...tags })).toBeNull();
    }
  });
  it('skips open water, which is not safe to send people to, and placeholder names', () => {
    for (const name of ['Kornokli Stream', 'Kornokli Dam', 'Fosu Lagoon', 'Pleyo Riverwater Site', 'no']) {
      expect(describeService({ name, amenity: 'drinking_water' })).toBeNull();
    }
  });
  it('keeps taps and wells, and eateries named after water', () => {
    expect(describeService({ name: 'Mechanized borehole tap', man_made: 'water_tap' })?.category).toBe('civic.water_point');
    expect(describeService({ name: 'River View Restaurant', amenity: 'restaurant' })?.category).toBe('food.restaurant');
  });
});
