import { getJson, getPlaces, type Place, type Point, pointText, type Where } from './api';
import { isNearGhana } from './geo';

type Found = { places: Place[]; radius: number };

const LIMIT = 20;
const NOT_PUBLIC = ['customers', 'private', 'no'];

export const NEARBY = 2000;
export const FURTHEST = 50_000;

const isPublic = ({ attributes }: Place) => !NOT_PUBLIC.includes(String((attributes as Record<string, unknown>).access));

export const toiletsPath = (from: Point, radius: number) => `/v1/toilets?near=${pointText(from)}&radius=${radius}&limit=${LIMIT}`;

export const toiletsCode = (from: Point, radius: number) => [
  'const { data } = await placesgh.toilets({',
  `  near: '${pointText(from)}',`,
  `  radius: ${radius},`,
  `  limit: ${LIMIT},`,
  '});',
  '',
  'const [closest] = data;',
  'console.log(closest?.location, closest?.directions_url);',
];

async function within(from: Point, radius: number): Promise<Found> {
  const { data } = await getPlaces(toiletsPath(from, radius));

  return { places: data.filter(isPublic), radius };
}

export async function findToilets(from: Point): Promise<Found> {
  const nearby = await within(from, NEARBY);

  return nearby.places.length ? nearby : within(from, FURTHEST);
}

export async function isInGhana(point: Point) {
  if (!isNearGhana(point)) return false;

  const { region } = await getJson<Where>(`/v1/where?lat=${point.lat.toFixed(4)}&lng=${point.lng.toFixed(4)}`);

  return !!region;
}
