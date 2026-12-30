import { strict as assert } from 'node:assert';
import { test } from 'vitest';
import { containsPin, parseCell } from './address-cell';

const sample = {
  GPSName: 'AK0411588',
  PostCode: 'AK041',
  CenterLatitude: 6.689040537083848,
  CenterLongitude: -1.60728801027304,
  NorthLat: 6.68906301828379,
  NorthLong: -1.60731062207482,
  SouthLat: 6.68901807920224,
  SouthLong: -1.60731062207482,
  EastLat: 6.68901807920224,
  EastLong: -1.60726570631061,
  WestLat: 6.68906301828379,
  WestLong: -1.60726570631061,
};

test('preserves the reported centre and orders negative longitudes by value', () => {
  const cell = parseCell('AK-041-1588', sample);
  assert.ok(cell);
  assert.deepEqual(cell.center, { lat: sample.CenterLatitude, lng: sample.CenterLongitude });
  assert.deepEqual(cell.bounds, { north: sample.NorthLat, south: sample.SouthLat, east: sample.EastLong, west: sample.NorthLong });
  assert.ok(containsPin(cell.bounds, { lat: sample.NorthLat, lng: sample.NorthLong }));
  assert.ok(!containsPin(cell.bounds, { lat: sample.CenterLatitude, lng: sample.EastLong + 0.001 }));
});

test('rejects missing or inconsistent address and geometry evidence', () => {
  for (const cell of [
    {},
    { ...sample, GPSName: 'AK0411589' },
    { ...sample, PostCode: 'AK41' },
    { ...sample, CenterLongitude: -1.7 },
    { ...sample, CenterLatitude: Number.NaN },
    { ...sample, WestLong: sample.NorthLong },
    { ...sample, NorthLat: 6.7, WestLat: 6.7 },
  ])
    assert.equal(parseCell('AK-041-1588', cell), null);
});
