import { addMissing } from './add-missing';
import source from './sources/osm-community-services';
import type { Task } from './task';

export const communityServicesTask: Task = {
  description: 'Named eateries, sports facilities, water and waste services not listed yet (January 2027)',
  run: (db) => addMissing(db, source),
};
