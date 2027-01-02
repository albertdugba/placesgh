import { assignAreas } from './areas/assign';
import { importBoundaries } from './areas/boundaries';
import { importLocalities } from './areas/localities';
import { cleanUpTask } from './clean-up';
import { communityServicesTask } from './community-services';
import { ingestSource } from './ingest-source';
import { publicPlacesTask } from './public-places';
import { reviewedBatchTask } from './reviewed-batch';
import { sources } from './sources';
import type { Task } from './task';
import { troTroStationsTask } from './tro-tro-stations';

const sourceTasks = Object.fromEntries(
  sources.map((source): [string, Task] => [source.name, { description: source.description, run: (db) => ingestSource(db, source) }]),
);

export const tasks: Record<string, Task> = {
  boundaries: { description: 'Region and district (MMDA) boundaries from OSM', run: importBoundaries },
  localities: { description: 'Cities, towns, villages and neighbourhoods from OSM', run: importLocalities },
  'assign-areas': {
    description: 'Assign region, district, town and neighbourhood to places',
    run: assignAreas,
  },
  'clean-up-2026-12': cleanUpTask,
  'public-places-2027-01': publicPlacesTask,
  'reviewed-places-2027-01': reviewedBatchTask,
  'community-services-2027-01': communityServicesTask,
  'tro-tro-stations-2027-01': troTroStationsTask,
  ...sourceTasks,
};

export const ALL_TASKS = ['boundaries', 'localities', ...sources.map((source) => source.name)];
