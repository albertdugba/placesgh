import { expect, it } from 'vitest';
import { compactPostcode } from './postcode';
import { ListPlacesQuery } from './schemas';

it('preserves significant digits and accepts extended prefixes', () => {
  for (const [value, expected] of Object.entries({
    ' ga-183 ': 'GA183',
    'AK-W004': 'AKW004',
    'g4-152': 'G4152',
    'AKW-004': 'AKW004',
  })) {
    expect(compactPostcode(ListPlacesQuery.parse({ postcode: value }).postcode ?? '')).toBe(expected);
  }
});
it('rejects incomplete, wildcard and full address values', () => {
  for (const postcode of ['', 'GA18', 'GA183%', '+233', 'GA-183-8164', 'GA1838164'])
    expect(ListPlacesQuery.safeParse({ postcode }).success).toBe(false);
});
