import { expect, it } from 'vitest';
import { addDestinations } from './add-destinations';
import type { Route, Station } from './types';

const METRE = 1 / 111_195;

const station = (sourceId: string, metresNorth: number, over: Partial<Station> = {}): Station => ({
  sourceId,
  category: 'transport.lorry_station',
  location: { lat: 5.56 + metresNorth * METRE, lng: -0.23 },
  tags: {},
  ...over,
});

const route = (to: string, over: Partial<Route> = {}): Route => ({
  from: 'Kaneshie',
  to,
  start: station('node/stop', 0, { name: 'Kaneshie' }),
  ...over,
});

const summary = (stations: Station[], routes: Route[]) =>
  addDestinations(stations, routes).map(({ sourceId, name, destinations }) => [sourceId, name, destinations.map((to) => to.name)]);

it('keeps what is known about a route and marks it unconfirmed', () => {
  const [found] = addDestinations([], [route('Madina', { ref: '422', minutes: 45, operator: 'GPRTU' })]);

  expect(found?.destinations).toEqual([{ name: 'Madina', route: '422', minutes: 45, operator: 'GPRTU', confirmed_at: null }]);
});

it('lists a destination once, in alphabetical order, and never the station itself', () => {
  const routes = [route('Sukura'), route('Korle Bu'), route('Korle Bu'), route('Kaneshie')];

  expect(summary([], routes)).toEqual([['node/stop', 'Kaneshie', ['Korle Bu', 'Sukura']]]);
});

it('names an unnamed station after the routes that start there', () => {
  expect(summary([station('way/1', 20)], [route('Sukura')])).toEqual([['way/1', 'Kaneshie', ['Sukura']]]);
});

it('leaves an unnamed station unnamed when its neighbour has the routes', () => {
  const stations = [station('way/1', 80), station('node/2', 10, { name: 'Kaneshie Market Station' })];

  expect(summary(stations, [route('Sukura')])).toEqual([
    ['way/1', undefined, []],
    ['node/2', 'Kaneshie Market Station', ['Sukura']],
  ]);
});

it('puts the place first when a loading bay is mapped by where its cars go', () => {
  expect(summary([station('node/1', 47, { name: 'Banana Inn' })], [route('Camara')])).toEqual([
    ['node/1', 'Kaneshie (Banana Inn)', ['Camara']],
  ]);
  expect(summary([station('node/1', 47, { name: 'Taxi Rank' })], [route('Camara')])).toEqual([
    ['node/1', 'Kaneshie Taxi Rank', ['Camara']],
  ]);
});

it('prefers a station with the same name over a closer one without it', () => {
  const stations = [station('node/1', 20, { name: 'Banana Inn' }), station('node/2', 90, { name: 'Kaneshie Market Station' })];

  expect(summary(stations, [route('Osu')])).toEqual([
    ['node/1', 'Kaneshie (Banana Inn)', []],
    ['node/2', 'Kaneshie Market Station', ['Osu']],
  ]);
});

it('makes the first stop a station when none is near, or only a coach terminal is', () => {
  const far = station('node/1', 160, { name: 'Kaneshie Market Station' });
  const coach = station('node/2', 10, { name: 'VIP', category: 'transport.coach_terminal' });

  expect(summary([far, coach], [route('Osu')])).toEqual([
    ['node/1', 'Kaneshie Market Station', []],
    ['node/2', 'VIP', []],
    ['node/stop', 'Kaneshie', ['Osu']],
  ]);
});
