import { expect, it } from 'vitest';
import { joinStations } from './join-stations';
import type { Station } from './types';

const METRE = 1 / 111_195;

const station = (sourceId: string, metresNorth: number, over: Partial<Station> = {}): Station => ({
  sourceId,
  name: 'Madina Station',
  category: 'transport.lorry_station',
  location: { lat: 5.67 + metresNorth * METRE, lng: -0.17 },
  tags: {},
  ...over,
});

const idsOf = (stations: Station[]) => joinStations(stations).map(({ sourceId }) => sourceId);

it('keeps the mapped station when its stop is mapped too', () => {
  const stop = station('node/1', 0, { tags: { highway: 'bus_stop' } });
  const outline = station('way/2', 40, { name: 'Madina Market Station', tags: { amenity: 'bus_station' } });

  expect(idsOf([stop, outline])).toEqual(['way/2']);
});

it('joins the same name up to 200 m apart, ignoring words for the kind of place', () => {
  expect(idsOf([station('node/1', 0), station('node/2', 180, { name: 'Madina Lorry Park' })])).toEqual(['node/1']);
  expect(idsOf([station('node/1', 0), station('node/2', 220)])).toEqual(['node/1', 'node/2']);
});

it('keeps neighbours with other names, and a taxi rank beside a tro-tro station', () => {
  expect(idsOf([station('node/1', 0), station('node/2', 80, { name: 'Zongo Junction' })])).toHaveLength(2);
  expect(idsOf([station('node/1', 0), station('node/2', 3, { category: 'transport.taxi_rank' })])).toHaveLength(2);
});
