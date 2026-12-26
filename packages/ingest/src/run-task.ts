import { type Db, ingestRuns, newRunId } from '@placesgh/db';
import { eq } from 'drizzle-orm';
import type { Task, TaskResult } from './task';

/** `recordAs` is the name the run gets in `ingest_runs`. */
export type NamedTask = { recordAs: string; task: Task };

const formatResult = (result: TaskResult) =>
  Object.entries(result)
    .map(([key, value]) => `${key}=${value}`)
    .join(', ');

async function recordSuccess(db: Db, runId: string, result: TaskResult) {
  await db
    .update(ingestRuns)
    .set({
      status: 'succeeded',
      added: result.added ?? result.districts_added ?? 0,
      updated: result.updated ?? result.districts_updated ?? 0,
      unchanged: result.unchanged ?? 0,
      rejected: result.rejected ?? 0,
      finishedAt: new Date(),
    })
    .where(eq(ingestRuns.id, runId));
}

async function recordFailure(db: Db, runId: string, error: unknown) {
  await db
    .update(ingestRuns)
    .set({ status: 'failed', error: String(error), finishedAt: new Date() })
    .where(eq(ingestRuns.id, runId));
}

export async function runTask(db: Db, { recordAs, task }: NamedTask): Promise<boolean> {
  const runId = newRunId();

  await db.insert(ingestRuns).values({ id: runId, source: recordAs, status: 'running' });
  console.log(`▶ ${recordAs}: ${task.description}`);

  try {
    const result = await task.run(db);
    await recordSuccess(db, runId, result);
    console.log(`✔ ${recordAs}: ${formatResult(result)}`);
    return true;
  } catch (error) {
    await recordFailure(db, runId, error);
    console.error(`✗ ${recordAs} failed:`, error);
    return false;
  }
}
