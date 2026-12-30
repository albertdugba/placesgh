import type { Point } from './api';

const METRES_PER_DEGREE = 111_320;

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** How far east and north one point is from another, in metres. Accurate enough across a city. */
export function offset(from: Point, to: Point) {
  return {
    east: (to.lng - from.lng) * METRES_PER_DEGREE * Math.cos(radians(from.lat)),
    north: (to.lat - from.lat) * METRES_PER_DEGREE,
  };
}

/** The point a number of metres away in a compass direction. */
export function pointFrom({ lat, lng }: Point, heading: number, metres: number): Point {
  const east = Math.sin(radians(heading)) * metres;
  const north = Math.cos(radians(heading)) * metres;

  return { lat: lat + north / METRES_PER_DEGREE, lng: lng + east / (METRES_PER_DEGREE * Math.cos(radians(lat))) };
}

export function metresBetween(from: Point, to: Point) {
  const { east, north } = offset(from, to);

  return Math.round(Math.hypot(east, north));
}

export function bearing(from: Point, to: Point) {
  const { east, north } = offset(from, to);

  return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
}

export const compassName = (degrees: number) => COMPASS[Math.round(degrees / 45) % COMPASS.length]!;

const GHANA = { south: 4.5, north: 11.3, west: -3.4, east: 1.3 };

export const isNearGhana = ({ lat, lng }: Point) => lat >= GHANA.south && lat <= GHANA.north && lng >= GHANA.west && lng <= GHANA.east;
