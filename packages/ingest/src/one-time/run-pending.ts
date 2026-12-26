import { createDb, type Db, ingestRuns } from '@placesgh/db';
import { and, eq, like, sql } from 'drizzle-orm';
import { runTask } from '../run-task';
import { tasks } from '../tasks';
import type { OneTimeImport } from './imports';

const RECORD_PREFIX = 'once:';
const IMPORTS_LOCK_ID = 727_003;

const recordName = ({ id }: OneTimeImport) => `${RECORD_PREFIX}${id}`;

async function findPending(db: Db, imports: OneTimeImport[]): Promise<OneTimeImport[]> {
  const done = await db
    .select({ source: ingestRuns.source })
    .from(ingestRuns)
    .where(and(like(ingestRuns.source, `${RECORD_PREFIX}%`), eq(ingestRuns.status, 'succeeded')));
  const names = new Set(done.map(({ source }) => source));

  return imports.filter((oneTime) => !names.has(recordName(oneTime)));
}

async function runInOrder(db: Db, imports: OneTimeImport[]): Promise<boolean> {
  for (const oneTime of imports) {
    const task = tasks[oneTime.task];

    if (!task) throw new Error(`One-time import "${oneTime.id}" names an unknown task: ${oneTime.task}`);
    if (!(await runTask(db, { recordAs: recordName(oneTime), task }))) return false;
  }

  return true;
}

/** Holds a lock on its own connection, which Postgres releases even if this process is killed. */
async function withImportsLock(databaseUrl: string, run: () => Promise<boolean>): Promise<boolean> {
  const { db, close } = createDb(databaseUrl, { max: 1 });

  try {
    const [lock] = await db.execute<{ held: boolean }>(sql`select pg_try_advisory_lock(${IMPORTS_LOCK_ID}) as held`);

    return lock?.held ? await run() : true;
  } finally {
    await close();
  }
}

/**
 * Runs the imports this database hasn't finished yet, stopping at the first
 * failure. Returns whether all went well; a failed import runs again next time.
 */
export function runPendingImports(db: Db, databaseUrl: string, imports: OneTimeImport[]): Promise<boolean> {
  return withImportsLock(databaseUrl, async () => runInOrder(db, await findPending(db, imports)));
}
