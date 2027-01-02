import { addMissing } from './add-missing';
import source from './sources/osm-transport';
import type { Task } from './task';

export const troTroStationsTask: Task = {
  description: 'Tro-tro stations with their destinations, taxi ranks and coach terminals not listed yet (January 2027)',
  run: (db) => addMissing(db, source),
};
