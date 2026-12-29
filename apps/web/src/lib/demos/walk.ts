import { MAPBOX_TOKEN } from '../map';
import type { Point } from './api';
import { bearing, compassName, metresBetween } from './geo';

type Step = { startsAt: number; instruction: string };

export type Walk = { line: Point[]; reached: number[]; metres: number; minutes: number; steps: Step[] };

type Route = {
  distance: number;
  duration: number;
  geometry: { coordinates: [number, number][] };
  legs: { steps: { distance: number; maneuver: { instruction: string } }[] }[];
};

const METRES_PER_MINUTE = 80;

function distancesAlong(line: Point[]) {
  let total = 0;

  return line.map((point, index) => {
    if (index) total += metresBetween(line[index - 1]!, point);

    return total;
  });
}

function toSteps(route: Route): Step[] {
  let startsAt = 0;

  return route.legs.flatMap(({ steps }) =>
    steps.map(({ distance, maneuver }) => {
      const step = { startsAt, instruction: maneuver.instruction.replace(/\.$/, '') };
      startsAt += distance;

      return step;
    }),
  );
}

function toWalk(route: Route): Walk {
  const line = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
  const reached = distancesAlong(line);

  return {
    line,
    reached,
    metres: reached.at(-1)!,
    minutes: Math.max(1, Math.round(route.duration / 60)),
    steps: toSteps(route),
  };
}

function straightWalk(from: Point, to: Point): Walk {
  const metres = metresBetween(from, to);

  return {
    line: [from, to],
    reached: [0, metres],
    metres,
    minutes: Math.max(1, Math.round(metres / METRES_PER_MINUTE)),
    steps: [{ startsAt: 0, instruction: `Head ${compassName(bearing(from, to))}` }],
  };
}

/** Streets come from Mapbox. Without a token, or with no route, it is a straight line. */
export async function findWalk(from: Point, to: Point): Promise<Walk> {
  if (!MAPBOX_TOKEN) return straightWalk(from, to);

  const ends = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const query = new URLSearchParams({ geometries: 'geojson', overview: 'full', steps: 'true', access_token: MAPBOX_TOKEN });

  try {
    const response = await fetch(`https://api.mapbox.com/directions/v5/mapbox/walking/${ends}?${query}`);
    const { routes } = (await response.json()) as { routes?: Route[] };

    return routes?.[0] ? toWalk(routes[0]) : straightWalk(from, to);
  } catch {
    return straightWalk(from, to);
  }
}

export function pointAt({ line, reached, metres }: Walk, along: number): Point {
  const distance = Math.min(Math.max(along, 0), metres);
  const next = Math.max(
    1,
    reached.findIndex((reach) => reach >= distance),
  );
  const [start, end] = [line[next - 1]!, line[next]!];
  const share = (distance - reached[next - 1]!) / (reached[next]! - reached[next - 1]! || 1);

  return { lat: start.lat + (end.lat - start.lat) * share, lng: start.lng + (end.lng - start.lng) * share };
}

export const stepAt = ({ steps }: Walk, along: number) => steps.findLast(({ startsAt }) => startsAt <= along)!;
