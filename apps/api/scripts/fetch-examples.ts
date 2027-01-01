// Saves real API responses as the example for each collection in the docs.
// Start the API first, then: pnpm --filter @placesgh/api examples
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { enrichment } from '../src/modules/places/enrichment';
import { PlaceDetailSchema, PlaceSchema } from '../src/modules/places/schemas';

type Example = { id: string; name: string; near?: string };

const API = process.env.EXAMPLES_API_URL ?? 'http://localhost:3000';

const OUTPUT = join(import.meta.dirname, '../src/modules/collections/examples.json');

const ACCRA_MALL = '5.6216,-0.1735';

// Each example is a well-known place; `near` gives it a real distance_m.
const EXAMPLES: Record<string, Example> = {
  schools: { id: 'gh_pl_ye3vf4rk7j2g', name: 'Prempeh College' },
  churches: { id: 'gh_pl_jykfcjwm9pnp', name: 'Wesley Methodist Cathedral' },
  mosques: { id: 'gh_pl_8jc3wep7yh59', name: 'Central Mosque', near: '9.4008,-0.8393' },
  banks: { id: 'gh_pl_2s47pjy9tbr1', name: 'Ecobank' },
  atms: { id: 'gh_pl_5tmvp1p33xh4', name: 'Absa ATM', near: ACCRA_MALL },
  hospitals: { id: 'gh_pl_jcxb392b38zb', name: 'Komfo Anokye Teaching Hospital', near: '6.692,-1.623' },
  clinics: { id: 'gh_pl_3sv28nzmndtr', name: 'Pong-Tamale CHPS Clinic' },
  pharmacies: { id: 'gh_pl_tmttb458qgjd', name: 'Jinlet Pharmacy', near: ACCRA_MALL },
  emergency: { id: 'gh_pl_wb8jx2sekpmt', name: 'Airport Police Station', near: '5.6037,-0.187' },
  government: { id: 'gh_pl_5hyd3zvj34wb', name: 'Passport Head Office' },
  courts: { id: 'gh_pl_nrade23r1w2b', name: 'Supreme Court of Ghana' },
  tourism: { id: 'gh_pl_fmnsdj604trr', name: 'Cape Coast Castle' },
  telecom: { id: 'gh_pl_1y27g2vsp32p', name: 'MTN Service Centre' },
  markets: { id: 'gh_pl_hak1jqkpeh7w', name: 'Kejetia' },
  studentHostels: { id: 'gh_pl_046zhcjeceyk', name: 'Jodok Hostel' },
  forexBureaus: { id: 'gh_pl_q33vac97cd5c', name: 'Giosap Forex Bureau' },
  mobileMoney: { id: 'gh_pl_t135te3qqa7g', name: 'Brightness Plus Ventures' },
  accommodation: { id: 'gh_pl_7jnsccjvd53j', name: 'Kempinski Hotel Gold Coast City' },
  workspaces: { id: 'gh_pl_5d7neyy590pe', name: 'Ispace Foundation' },
  fuelStations: { id: 'gh_pl_m56brtzz6xs6', name: 'Fraga Oil' },
  libraries: { id: 'gh_pl_04bt0pgr6twj', name: 'Prempeh II Library' },
  parks: { id: 'gh_pl_0yx81mx4mvk5', name: 'NTI Park' },
  communityCentres: { id: 'gh_pl_0s9wkr5ev5pm', name: 'Ankwanda Community and Events Centre' },
  toilets: { id: 'gh_pl_h503b3a9a8bm', name: 'Public toilet', near: '5.1200,-1.2925' },
};

async function fetchExample(key: string, { id, name, near }: Example) {
  const params = new URLSearchParams({ q: name, limit: '50', ...(near && { near }) });
  const endpoint = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  const response = await fetch(`${API}/v1/${endpoint}?${params}`);

  if (!response.ok) throw new Error(`${name}: ${response.status} ${await response.text()}`);

  const { data } = (await response.json()) as { data: { id: string }[] };
  const place = data.find((candidate) => candidate.id === id);

  if (!place) throw new Error(`${name} (${id}) is not in the results any more; pick another place.`);

  return preview(place);
}

// Apply the current mapper even when refreshing from an older API deployment.
function preview(value: unknown) {
  const place = PlaceSchema.parse(value);
  return PlaceSchema.parse({ ...place, ...enrichment(place.attributes, place.image) });
}

const examples: Record<string, unknown> = {};
for (const [key, example] of Object.entries(EXAMPLES)) {
  examples[key] = await fetchExample(key, example);
}

const response = await fetch(`${API}/v1/places/${EXAMPLES.schools.id}`);
if (!response.ok) throw new Error(`School detail: ${response.status}`);
const detail = PlaceDetailSchema.parse(await response.json());
examples.schoolSources = detail.sources;

writeFileSync(OUTPUT, `${JSON.stringify(examples, null, 2)}\n`);
console.log(`Saved ${Object.keys(EXAMPLES).length} examples to ${OUTPUT}`);
