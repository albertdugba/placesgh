// pnpm ingest:pending
import { createDb } from '@placesgh/db';
import { IMPORT_STATEMENT_TIMEOUT_MS } from '../task';
import { ONE_TIME_IMPORTS } from './imports';
import { runPendingImports } from './run-pending';

const databaseUrl = process.env.DATABASE_URL!;
const { db, close } = createDb(databaseUrl, { max: 2, statementTimeoutMs: IMPORT_STATEMENT_TIMEOUT_MS });

try {
  if (!(await runPendingImports(db, databaseUrl, ONE_TIME_IMPORTS))) process.exitCode = 1;
} finally {
  await close();
}
