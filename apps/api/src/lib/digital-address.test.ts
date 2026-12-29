import { expect, it } from 'vitest';
import { normalizeDigitalAddress } from './digital-address';

it('normalizes full addresses without network access', () => {
  expect(normalizeDigitalAddress('ga1838164')).toBe('GA-183-8164');
  expect(normalizeDigitalAddress('AK-W484-3119')).toBe('AKW-484-3119');
  expect(normalizeDigitalAddress('G4-152-7026')).toBe('G4-152-7026');
  expect(normalizeDigitalAddress('GA183')).toBeUndefined();
});
