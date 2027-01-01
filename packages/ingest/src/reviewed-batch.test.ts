import { expect, it } from 'vitest';
import { ONE_TIME_IMPORTS } from './one-time/imports';
import { checkRows, readBatch } from './reviewed-batch';

const rows = readBatch();

it('registers the reviewed batch once and preserves source identities', () => {
  const task = 'reviewed-places-2027-01';
  expect(ONE_TIME_IMPORTS.filter((entry) => entry.task === task)).toEqual([{ id: task, task }]);
  expect(rows.filter((r) => r.source === 'osm')).toHaveLength(1603);
  expect(rows.filter((r) => r.source === 'overture')).toHaveLength(397);
  expect(rows.filter((r) => r.source === 'nia' && r.category === 'government.nia')).toHaveLength(118);
});

it('rejects duplicate place IDs, addresses and source links', () => {
  const first = rows[0]!;
  const second = rows[1]!;
  expect(() => checkRows([first, { ...second, id: first.id }])).toThrow(/Duplicate/);
  expect(() => checkRows([first, { ...first, id: second.id, sourceId: second.sourceId }])).toThrow(/Duplicate/);
  expect(() => checkRows([first, { ...second, source: first.source, sourceId: first.sourceId }])).toThrow(/Duplicate/);
});

it('rejects malformed addresses and cells that do not contain the pin and centre', () => {
  const row = rows[0]!;
  const outside = { ...row.location, lat: row.bounds.north + 0.001 };
  expect(() => checkRows([{ ...row, digitalAddress: 'GA' }])).toThrow(/Invalid address/);
  expect(() => checkRows([{ ...row, location: outside }])).toThrow(/Invalid address/);
  expect(() => checkRows([{ ...row, digitalAddressCenter: outside }])).toThrow(/Invalid address/);
});
