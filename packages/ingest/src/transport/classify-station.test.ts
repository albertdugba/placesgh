import { expect, it } from 'vitest';
import { classifyStation } from './classify-station';

it.each([
  [{ amenity: 'bus_station', name: 'Kaneshie Market Station' }, 'transport.lorry_station'],
  [{ amenity: 'bus_station' }, 'transport.lorry_station'],
  [{ highway: 'bus_stop', name: 'Achimota New Station' }, 'transport.lorry_station'],
  [{ amenity: 'parking', name: 'Denu Lorry Park' }, 'transport.lorry_station'],
  [{ amenity: 'taxi', name: 'Circle UTC' }, 'transport.taxi_rank'],
  [{ amenity: 'bus_station', name: 'Ho STC Terminal' }, 'transport.coach_terminal'],
  [{ amenity: 'bus_station', name: 'O.A Bus Station' }, 'transport.coach_terminal'],
  [{ amenity: 'bus_station', name: 'Tamale', operator: 'Metro Mass Transit' }, 'transport.coach_terminal'],
])('lists %o as %s', (tags, category) => {
  expect(classifyStation(tags as Record<string, string>)).toBe(category);
});

it.each([
  { highway: 'bus_stop', name: 'Kotobabi Police Station' },
  { highway: 'bus_stop', name: 'Goil Filling Station' },
  { highway: 'bus_stop', name: 'Madina' },
  { highway: 'residential', name: 'New Lorry Station Road' },
  { amenity: 'police', name: 'Achimota New Station Police Station' },
  { amenity: 'marketplace', name: 'Nii Adjor Market/ Lorry Terminal' },
  { amenity: 'bus_station', name: 'Old Station', disused: 'yes' },
])('leaves out %o', (tags) => {
  expect(classifyStation(tags as unknown as Record<string, string>)).toBeNull();
});
