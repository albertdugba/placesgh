import { expect, it } from 'vitest';
import { withoutLinked } from './community-services';
import type { SourceRecord } from './define-source';

const record = (sourceId: string): SourceRecord => ({
  sourceId,
  name: 'Sample',
  category: 'food.restaurant',
  location: { lat: 6, lng: -1 },
});

it('leaves linked places alone, so reviewed pins and address cells are not overwritten', () => {
  const records = [record('way/1'), record('node/1'), record('node/2')];

  expect(withoutLinked(records, new Set(['way/1', 'node/2']))).toEqual([record('node/1')]);
});
