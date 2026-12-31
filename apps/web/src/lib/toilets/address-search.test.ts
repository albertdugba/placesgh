import { describe, expect, it } from 'vitest';
import { looksLikeAddress, readAddress } from './address-search';

describe('readAddress', () => {
  it.each(['GA-142-3076', 'ga-142-3076', 'GA 142 3076', 'GA1423076', ' ga142-3076 '])('reads %s', (text) => {
    expect(readAddress(text)).toEqual({ area: 'GA-142', full: 'GA-142-3076' });
  });

  it('reads longer area codes with and without dashes', () => {
    expect(readAddress('HA00039835')?.full).toBe('HA-0003-9835');
    expect(readAddress('E3-04021-1234')?.full).toBe('E3-04021-1234');
  });

  it('reads a postcode on its own', () => {
    expect(readAddress('ga142')).toEqual({ area: 'GA-142' });
  });

  it('leaves towns and half-typed addresses alone', () => {
    expect(readAddress('Koforidua')).toBeUndefined();
    expect(readAddress('GA-14')).toBeUndefined();
    expect(looksLikeAddress('GA-14')).toBe(true);
    expect(looksLikeAddress('Ho')).toBe(false);
  });
});
