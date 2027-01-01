import { describe, expect, it } from 'vitest';
import { validate } from '../validate';
import { describeService } from './osm-community-services';
import { type Tags, toOsmRecords } from './osm-records';

describe('community services', () => {
  const cases: [Tags, string][] = [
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
      { amenity: 'restaurant' },
      { amenity: 'fuel' },
      { amenity: 'post_office' },
      { amenity: 'bus_station' },
    ];
    for (const tags of excluded) {
      expect(describeService({ name: 'Example', amenity: 'water_point', ...tags })).toBeNull();
    }
  });
});
