import { type Db, placeSources } from '@placesgh/db';
import { and, eq, inArray } from 'drizzle-orm';
import { assignAreas } from './areas/assign';
import type { SourceRecord } from './define-source';
import source from './sources/osm-community-services';
import type { Task, TaskResult } from './task';
import { type UpsertResult, upsertRecord } from './upsert';
import { validate } from './validate';

type Counts = Record<UpsertResult | 'rejected', number>;

async function fetchRecords(): Promise<SourceRecord[]> {
  const records: SourceRecord[] = [];

  for await (const record of await source.fetch()) records.push(record);

  return records;
}

async function findLinkedIds(db: Db, records: SourceRecord[]): Promise<Set<string>> {
  const ids = records.map(({ sourceId }) => sourceId);
  const linked = await db
    .select({ sourceId: placeSources.sourceId })
    .from(placeSources)
    .where(and(eq(placeSources.source, source.id), inArray(placeSources.sourceId, ids)));

  return new Set(linked.map(({ sourceId }) => sourceId));
}

export const withoutLinked = (records: SourceRecord[], linked: Set<string>) => records.filter(({ sourceId }) => !linked.has(sourceId));

async function run(db: Db): Promise<TaskResult> {
  const records = await fetchRecords();
  const unlinked = withoutLinked(records, await findLinkedIds(db, records));
  const counts: Counts = { added: 0, matched: 0, updated: 0, unchanged: records.length - unlinked.length, held_back: 0, rejected: 0 };

  for (const record of unlinked) counts[validate(record) ? 'rejected' : await upsertRecord(db, source, record)]++;

  return { ...counts, ...(await assignAreas(db)) };
}

export const communityServicesTask: Task = {
  description: 'Named eateries, sports facilities, water and waste services not listed yet (January 2027)',
  run,
};
