/**
 * An import every database runs once, in this order. `id` is how a database
 * remembers it, so never change or reuse one. `task` is a `pnpm ingest` task.
 */
export type OneTimeImport = { id: string; task: string };

export const ONE_TIME_IMPORTS: OneTimeImport[] = [
  { id: 'wikidata-attractions-2026-12', task: 'wikidata-attractions' },
  { id: 'community-jambo-spaces-2026-12', task: 'community' },
  { id: 'osm-everyday-places-2026-12', task: 'osm-everyday' },
  { id: 'osm-education-details-2026-12', task: 'osm-education' },
  { id: 'osm-finance-details-2026-12', task: 'osm-finance' },
  { id: 'data-clean-up-2026-12', task: 'clean-up-2026-12' },
  { id: 'reviewed-places-2027-01', task: 'reviewed-places-2027-01' },
  { id: 'community-services-2027-01', task: 'community-services-2027-01' },
  { id: 'tro-tro-stations-2027-01', task: 'tro-tro-stations-2027-01' },
];
