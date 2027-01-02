import { expect, it } from 'vitest';
import type { OverpassElement } from '../sources/overpass';
import { readRoutes } from './read-routes';

const stop: OverpassElement = { type: 'node', id: 1, lat: 5.58, lon: -0.2, tags: { name: 'Nima Station' } };

const relation = (tags: Record<string, string>, ref = 1) =>
  ({
    type: 'relation',
    id: 9,
    tags,
    members: [
      { type: 'way', ref: 5, role: '' },
      { type: 'node', ref, role: 'platform' },
    ],
  }) as OverpassElement;

it('reads where a route loads, with one spelling per place', () => {
  const [route] = readRoutes([stop, relation({ from: 'Nima Station', to: 'Ashiaman', ref: '12', travel_time: '40' })]);

  expect(route).toMatchObject({
    from: 'Nima',
    to: 'Ashaiman',
    ref: '12',
    minutes: 40,
    start: { sourceId: 'node/1', name: 'Nima Station' },
  });
});

it('keeps different places apart', () => {
  const routes = readRoutes([
    stop,
    relation({ from: 'Nima', to: 'Circle Overhead' }),
    relation({ from: 'Nima', to: 'Odorna' }),
    relation({ from: 'Nima', to: 'Circle' }),
  ]);

  expect(routes.map(({ to }) => to)).toEqual(['Circle Overhead', 'Circle Odorna', 'Circle']);
});

it('skips a route without an end or a mapped first stop, and a travel time that is not in minutes', () => {
  expect(readRoutes([stop, relation({ from: 'Nima' }), relation({ from: 'Nima', to: 'Circle' }, 2)])).toEqual([]);
  expect(readRoutes([stop, relation({ from: 'Nima', to: 'Circle', travel_time: '1:10' })])[0]?.minutes).toBeUndefined();
});
