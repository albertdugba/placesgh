import { expect, it } from 'vitest';
import { enrichment } from '../places/enrichment';
import { PlaceDetailSchema, PlaceListSchema } from '../places/schemas';
import { EXAMPLES } from './examples';

const { schoolSources, ...collections } = EXAMPLES;

for (const [key, place] of Object.entries(collections)) {
  it(`keeps the ${key} preview in sync with public place fields`, () => {
    const page = { data: [place], next_cursor: null };
    expect(PlaceListSchema.parse(page)).toEqual(page);
    expect(place).toMatchObject(enrichment(place.attributes, place.image));
  });
}

it('shows the same school and its sources in the detail preview', () => {
  const detail = { ...collections.schools, sources: schoolSources };
  expect(PlaceDetailSchema.parse(detail)).toEqual(detail);
  expect(detail.sources.length).toBeGreaterThan(0);
});
