import assert from 'node:assert/strict';
import { test } from 'vitest';
import { containsPin } from './address-cell';
import { reviewedPlaces } from './public-places';
import { validate } from './validate';

test('every reviewed place is valid and its pin is inside its digital address', () => {
  for (const place of reviewedPlaces) {
    assert.equal(validate(place), null, place.name);
    assert.ok(containsPin(place.bounds, place.location), place.name);
  }
});

test('no two reviewed places share a source record or a digital address', () => {
  assert.equal(new Set(reviewedPlaces.map(({ sourceId }) => sourceId)).size, reviewedPlaces.length);
  assert.equal(new Set(reviewedPlaces.map(({ digitalAddress }) => digitalAddress)).size, reviewedPlaces.length);
});
