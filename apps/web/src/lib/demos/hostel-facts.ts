import { formatDistance } from '../format';
import type { Place, Point } from './api';
import { bearing, compassName } from './geo';

type Contact = { text: string; href: string; label: string };

type Attributes = {
  phone?: string | string[];
  email?: string | string[];
  website?: string;
  internet_access?: string;
  'internet_access:fee'?: string;
  air_conditioning?: string;
  wheelchair?: string;
  opening_hours?: string;
  rooms?: string;
};

const INTERNET: Record<string, string> = { wlan: 'Wi-Fi', yes: 'Internet' };
const HOURS = /^(\d\d:\d\d)-(\d\d:\d\d)$/;

const attributesOf = ({ attributes }: Place) => attributes as Attributes;

const listOf = (value: string | string[] | undefined) => [value ?? []].flat();

function internetOf({ internet_access: kind, 'internet_access:fee': fee }: Attributes) {
  const name = INTERNET[kind ?? ''];
  if (!name) return undefined;
  if (fee === 'no') return `Free ${name}`;

  return fee === 'yes' ? `${name} (paid)` : name;
}

function hoursOf({ opening_hours: hours = '' }: Attributes) {
  if (hours === '24/7') return 'Open 24 hours';
  const [, opens, closes] = HOURS.exec(hours) ?? [];

  return opens && `Open ${opens} to ${closes === '24:00' ? 'midnight' : closes}`;
}

const joined = (parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' · ');

export const nicknameOf = ({ alt_names: [nickname] }: Place) => nickname;

export const whereabouts = (campus: Point, { location, distance_m: distance }: Place) =>
  `${formatDistance(distance)} ${compassName(bearing(campus, location))}`;

export function comforts(hostel: Place) {
  const attributes = attributesOf(hostel);

  return joined([
    internetOf(attributes),
    attributes.air_conditioning === 'yes' && 'Air conditioning',
    attributes.rooms && `${attributes.rooms} rooms`,
    attributes.wheelchair === 'yes' && 'Wheelchair access',
    hoursOf(attributes),
  ]);
}

export function contactsOf(hostel: Place): Contact[] {
  const { phone, email, website } = attributesOf(hostel);
  const name = hostel.display_name;

  return [
    ...listOf(phone).map((number) => ({ text: number, href: `tel:${number.replace(/\s/g, '')}`, label: `Call ${name} on ${number}` })),
    ...listOf(email).map((address) => ({ text: 'Email', href: `mailto:${address}`, label: `Email ${name}` })),
    ...(website && URL.canParse(website) && /^https?:/.test(website)
      ? [{ text: 'Website', href: website, label: `Website of ${name}` }]
      : []),
  ];
}
