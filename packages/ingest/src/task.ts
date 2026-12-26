import type { Db } from '@placesgh/db';

export type TaskResult = Record<string, number>;

export type Task = {
  description: string;
  run: (db: Db) => Promise<TaskResult>;
};

export const IMPORT_STATEMENT_TIMEOUT_MS = 10 * 60_000;
