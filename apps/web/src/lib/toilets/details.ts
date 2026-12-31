import { one } from '../demos/dom';
import { openingAt } from '../demos/opening-hours';
import type { Toilet } from './toilets';

type Facts = NonNullable<Toilet['facts']>;
const unknown = '';
const labels = new Map(
  Object.entries({
    yes: 'Yes',
    no: 'No',
    limited: 'Limited',
    flush: 'Flush',
    pitlatrine: 'Pit latrine',
    VIP_Latrine: 'VIP latrine',
    bucket: 'Bucket',
    seated: 'Seated',
    squat: 'Squat',
    urinal: 'Urinal',
  }),
);

function label(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return unknown;
  return value
    .split(';')
    .map((part) => labels.get(part) ?? part.replaceAll('_', ' '))
    .join(' · ');
}

export function feeText({ fee, charge }: Facts) {
  if (fee === 'no') return 'Free';
  if (charge) return String(charge);
  return fee === 'yes' ? 'Paid' : label(fee);
}

function availability(value: unknown) {
  if (value === 'yes' || value === true) return 'Yes';
  if (value === 'no' || value === false) return 'No';
  return 'Unverified';
}

function genderAvailability(value: unknown) {
  const recorded = availability(value);
  return recorded === 'Unverified' ? 'Yes' : recorded;
}

function list(rows: [string, string][]) {
  return rows.map(([title, value]) => {
    const row = document.createElement('div');
    const key = document.createElement('dt');
    const detail = document.createElement('dd');
    key.textContent = title;
    detail.textContent = value;
    if (value === 'Yes') detail.className = 'available';
    if (value === 'Unverified') detail.className = 'unverified';
    row.append(key, detail);
    return row;
  });
}

export function showDetails(root: HTMLElement, { facts: f = {} }: Toilet, now: Date) {
  const hours = f.opening_hours;
  const opening = openingAt(hours, now);
  const summary = one(root, '[data-facts]');
  const schedule =
    typeof hours === 'string' && hours !== '24/7' ? hours.replace(/^Mo-Su /, 'Daily ').replace(/(\d\d:\d\d)-/g, '$1–') : '';
  summary.textContent = [feeText(f), opening?.text, schedule].filter(Boolean).join(' · ');
  summary.hidden = !summary.textContent;

  const amenities: [string, string][] = [
    ['Toilet type', label(f['toilets:disposal'] ?? f.survey_type)],
    ['Fixtures', label(f['toilets:position'])],
    ['Wheelchair access', label(f['toilets:wheelchair'] ?? f.wheelchair)],
    ['Handwashing', availability(f['toilets:handwashing'])],
    ['Women', genderAvailability(f.female)],
    ['Men', genderAvailability(f.male)],
    ['Baby changing', availability(f.changing_table)],
    ['Baby washing', availability(f.baby_washing)],
  ];
  for (const [key, name] of Object.entries({
    drinking_water: 'Drinking water',
    'toilets:paper': 'Toilet paper',
    'toilets:soap': 'Soap',
    'toilets:menstrual_products': 'Menstrual products',
    'payment:cash': 'Cash',
    'payment:mobile_money': 'Mobile money',
    operator: 'Operator',
  })) {
    if (f[key] != null) amenities.push([name, label(f[key])]);
  }
  const known = amenities.filter(([, value]) => value !== unknown);
  one(root, '[data-amenities]').replaceChildren(...list(known));
  const notes = one(root, '[data-notes]');
  notes.textContent = [
    f.description,
    f['wheelchair:description'],
    f.survey_year && `Survey year ${f.survey_year}`,
    f.check_date && `Last checked ${f.check_date}`,
  ]
    .filter(Boolean)
    .join(' · ');
  notes.hidden = !notes.textContent;
}
