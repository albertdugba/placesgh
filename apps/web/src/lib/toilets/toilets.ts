import type { Point } from '../demos/api';
import { bearing, metresBetween } from '../demos/geo';
import { openingAt } from '../demos/opening-hours';
import { toiletFacts } from '../demos/toilet-facts';

export type Use = 'public' | 'customers' | 'unconfirmed';

export type Toilet = Point & {
  id: string;
  name?: string;
  area: string;
  town: string;
  region: string;
  use: Use;
  code?: string;
  facts?: Record<string, unknown>;
};

export type Nearby = { toilet: Toilet; metres: number; heading: number };

export type Town = { name: string; count: number; middle: Point };

export type Want = 'public' | 'free' | 'flush' | 'wheelchair';

const FURTHEST_METRES = 50_000;
const MOST_LISTED = 25;

const WANTED: Record<Want, (toilet: Toilet) => boolean> = {
  public: ({ use }) => use === 'public',
  free: ({ facts }) => facts?.fee === 'no',
  flush: ({ facts }) => facts?.['toilets:disposal'] === 'flush',
  wheelchair: ({ facts }) => (facts?.['toilets:wheelchair'] ?? facts?.wheelchair) === 'yes',
};

export async function loadToilets(): Promise<Toilet[]> {
  const { default: toilets } = await import('../../data/toilets.json');

  return toilets as Toilet[];
}

export const matching = (toilets: Toilet[], wants: Want[]) => toilets.filter((toilet) => wants.every((want) => WANTED[want](toilet)));

export function nearest(toilets: Toilet[], from: Point): Nearby[] {
  return toilets
    .map((toilet) => ({ toilet, metres: metresBetween(from, toilet), heading: bearing(from, toilet) }))
    .filter(({ metres }) => metres <= FURTHEST_METRES)
    .sort((a, b) => a.metres - b.metres)
    .slice(0, MOST_LISTED);
}

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

export function townsIn(toilets: Toilet[], region: string): Town[] {
  const byTown = Map.groupBy(
    toilets.filter((toilet) => toilet.region === region),
    ({ town }) => town,
  );

  return [...byTown]
    .map(([name, found]) => ({
      name,
      count: found.length,
      middle: { lat: average(found.map(({ lat }) => lat)), lng: average(found.map(({ lng }) => lng)) },
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function factsOf({ facts = {} }: Toilet, now: Date): string[] {
  const opening = openingAt(facts.opening_hours, now);

  const survey = facts.survey_year ? [`Seen in a ${facts.survey_year} survey`] : [];

  return [...(opening ? [opening.text] : []), ...toiletFacts(facts), ...survey];
}

export const USE_NAMES: Record<Use, string> = {
  public: 'Open to the public',
  customers: 'Customers only',
  unconfirmed: 'Not confirmed as public',
};

export const SHORT_USE_NAMES: Record<Use, string> = {
  public: 'Public',
  customers: 'Customers only',
  unconfirmed: 'Not confirmed',
};

export const directionsTo = ({ lat, lng }: Point) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
