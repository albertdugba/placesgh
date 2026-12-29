import assert from 'node:assert/strict';
import { getCategory } from '@placesgh/categories';
import { test } from 'vitest';
import type { SourceRecord } from '../define-source';
import wikidataAttractions from './wikidata-attractions';

const records = async (): Promise<SourceRecord[]> => {
  const result = await wikidataAttractions.fetch();
  if (Array.isArray(result)) return result;

  const collected: SourceRecord[] = [];
  for await (const record of result) collected.push(record);

  return collected;
};

test('every record has a known category and sits inside Ghana', async () => {
  for (const record of await records()) {
    assert.ok(getCategory(record.category), `${record.name}: unknown category ${record.category}`);
    assert.ok(record.location.lat >= 4.5 && record.location.lat <= 11.3, `${record.name}: latitude out of Ghana`);
    assert.ok(record.location.lng >= -3.4 && record.location.lng <= 1.3, `${record.name}: longitude out of Ghana`);
  }
});

test('source ids are Wikidata QIDs and unique', async () => {
  const ids = (await records()).map((record) => record.sourceId);

  for (const id of ids) assert.match(id, /^Q\d+$/);
  assert.equal(new Set(ids).size, ids.length, 'duplicate QID in the dataset');
});
