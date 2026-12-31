import type { Place } from '@placesgh/sdk';
import { getPlaces, type Point } from '../demos/api';
import type { Toilet } from './toilets';

/** `area` is the postcode part, like GA-142. `full` is only set once all of the address is typed. */
export type Address = { area: string; full?: string };

export type Spot = { point: Point; isExact: boolean };

const SPACED = /^([A-Z][A-Z0-9][A-Z]?)[\s-]*(\d{3,5})(?:[\s-]+(\d{4}))?$/;
const JOINED = /^([A-Z][A-Z0-9][A-Z]?)[\s-]*(\d{3,5})(\d{4})$/;
const ADDRESS_LIKE = /^[A-Z][A-Z0-9][A-Z]?[\s-]*\d[\d\s-]*$/;

export const looksLikeAddress = (text: string) => ADDRESS_LIKE.test(text.trim().toUpperCase());

/** Reads GA-142-3076 however it is typed: small letters, spaces or no dashes. */
export function readAddress(text: string): Address | undefined {
  const typed = text.trim().toUpperCase();
  const [, letters, middle, end] = typed.match(JOINED) ?? typed.match(SPACED) ?? [];
  if (!letters) return undefined;

  const area = `${letters}-${middle}`;

  return end ? { area, full: `${area}-${end}` } : { area };
}

export const toiletsAt = (toilets: Toilet[], { area, full }: Address) =>
  toilets.filter(({ code }) => (full ? code === full : code?.startsWith(`${area}-`)));

const pointOf = ({ digital_address_center, location }: Place): Point => digital_address_center ?? location;

function middleOf(points: Point[]): Point {
  const sum = points.reduce((total, { lat, lng }) => ({ lat: total.lat + lat, lng: total.lng + lng }));

  return { lat: sum.lat / points.length, lng: sum.lng / points.length };
}

async function findExact(full: string): Promise<Spot | undefined> {
  const [place] = (await getPlaces(`/v1/places?digital_address=${full}&limit=1`)).data;

  return place && { point: pointOf(place), isExact: true };
}

async function findArea(area: string): Promise<Spot | undefined> {
  const { data } = await getPlaces(`/v1/places?postcode=${area}&limit=50`);

  return data.length ? { point: middleOf(data.map(({ location }) => location)), isExact: false } : undefined;
}

/** Where an address is: the exact spot if we hold a place there, or else the middle of the places that share its postcode. */
export async function locateAddress({ area, full }: Address): Promise<Spot | undefined> {
  return (full && (await findExact(full))) || findArea(area);
}
