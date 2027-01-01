// Preview without creating an ingest_runs entry or starting any other task.
import { createDb } from '@placesgh/db';
import { runReviewedBatch } from './reviewed-batch';
import { IMPORT_STATEMENT_TIMEOUT_MS } from './task';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');

const { db, close } = createDb(process.env.DATABASE_URL, { max: 1, statementTimeoutMs: IMPORT_STATEMENT_TIMEOUT_MS });
try {
  const { added, unchanged, rejected } = await runReviewedBatch(db, true);
  console.log({ wouldInsert: added, existing: unchanged, conflicts: rejected });
} finally {
  await close();
}
