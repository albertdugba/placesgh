import { expect, it } from 'vitest';
import { buildStations } from './osm-transport';
import type { OverpassElement } from './overpass';

const bay: OverpassElement = {
  type: 'node',
  id: 5626517564,
  lat: 5.6068424,
  lon: -0.2464772,
  tags: { amenity: 'bus_station', name: 'Accra' },
};
const stop: OverpassElement = { type: 'node', id: 7, lat: 5.60685, lon: -0.2465, tags: { name: 'Abeka Lapaz' } };
const route = {
  type: 'relation',
  id: 9,
  tags: { from: 'Abeka Lapaz', to: 'Madina' },
  members: [{ type: 'node', ref: 7, role: 'platform' }],
} as OverpassElement;

it('keeps the mapped name as an alternative when the station is named by where it is', () => {
  expect(buildStations([bay], [stop, route])).toMatchObject([
    {
      sourceId: 'node/5626517564',
      name: 'Abeka Lapaz (Accra)',
      altNames: ['Accra'],
      category: 'transport.lorry_station',
      attributes: { destinations: [{ name: 'Madina', confirmed_at: null }] },
    },
  ]);
});

it('skips a station that neither OSM nor a route names', () => {
  expect(buildStations([{ ...bay, tags: { amenity: 'bus_station' } }], [])).toEqual([]);
});
