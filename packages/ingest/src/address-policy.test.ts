import { strict as assert } from 'node:assert';
import { type AddressCandidate, type AddressState, decideAddress } from '@placesgh/db';
import { test } from 'vitest';

const location = { lat: 5.55, lng: -0.12 };

const current: AddressState = { address: 'GA-123-1234', confidence: 70, locked: false, location };

const next: AddressCandidate = { source: 'coordinate', address: 'ga1235678', verifiedAt: new Date(), location };

test('normalizes, scores and replaces stronger nearby evidence', () => {
  const result = decideAddress(current, { ...next, distanceM: 50 });
  assert.equal(result.action, 'replace');
  assert.equal(result.address, 'GA-123-5678');
  assert.equal(result.score, 85);
});

test('weak or equal evidence cannot replace a stored address', () => {
  for (const source of ['community', 'osm'] as const) assert.equal(decideAddress(current, { ...next, source }).action, 'keep');
  assert.equal(decideAddress({ ...current, locked: true }, next).reason, 'locked');
  assert.equal(decideAddress({ ...current, confidence: 0 }, next).action, 'review');
});

test('conflicting, distant or missing evidence goes to review', () => {
  for (const evidence of [
    { conflict: 'pin_mismatch' },
    { distanceM: 50.01 },
    { location: { ...location, lat: 5.56 } },
    { location: undefined },
    { verifiedAt: undefined },
    { provenanceOnly: true },
  ]) {
    assert.equal(decideAddress(current, { ...next, ...evidence }).action, 'review');
  }
});

test('unrecognized priorities require manual review', () => {
  const result = decideAddress({ ...current, confidence: 42 }, next);
  assert.equal(result.reason, 'unclassified_existing');
});

test('fills gaps without clearing or inventing values', () => {
  const empty = { ...current, address: null, confidence: 0 };
  assert.equal(decideAddress(empty, next).action, 'fill');
  assert.equal(decideAddress(empty, { ...next, address: 'GA123' }).action, 'reject');
  assert.equal(decideAddress(empty, { ...next, provenanceOnly: true }).action, 'review');
  assert.equal(decideAddress(current, { ...next, address: current.address!, provenanceOnly: true }).action, 'metadata');
});
