import type { LngLat } from '@placesgh/db';
import type { Tags } from '../sources/osm-records';

export type StationCategory = 'transport.lorry_station' | 'transport.taxi_rank' | 'transport.coach_terminal';

/** `name` is missing until a route that starts there supplies one. */
export type Station = {
  sourceId: string;
  name?: string;
  category: StationCategory;
  location: LngLat;
  tags: Tags;
};

/** One direction of a tro-tro route. `start` is the first stop, where the car loads. */
export type Route = {
  from: string;
  to: string;
  ref?: string;
  minutes?: number;
  operator?: string;
  start: Station;
};

/** `confirmed_at` is the date a person checked the route; until then it may have changed. */
export type Destination = {
  name: string;
  route?: string;
  minutes?: number;
  operator?: string;
  confirmed_at: string | null;
};

export type StationWithDestinations = Station & { destinations: Destination[] };
