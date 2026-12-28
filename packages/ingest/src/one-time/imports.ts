/**
 * An import every database runs once, in this order. `id` is how a database
 * remembers it, so never change or reuse one. `task` is a `pnpm ingest` task.
 */
export type OneTimeImport = { id: string; task: string };

export const ONE_TIME_IMPORTS: OneTimeImport[] = [{ id: 'wikidata-attractions-2026-12', task: 'wikidata-attractions' }];
