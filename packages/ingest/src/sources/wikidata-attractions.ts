// Tourist attractions, heritage sites, parks, museums and beaches in Ghana
// from Wikidata (CC0). The snapshot in data/wikidata/attractions.json was
// audited by hand against what the database already held: Wikidata duplicates,
// forest-reserve land designations, active places of worship and junk labels
// were dropped, so what ships here is sights a visitor would actually go to.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { getCategory } from '@placesgh/categories';
import { z } from 'zod';
import { defineSource, type SourceRecord } from '../define-source';

const DATA_FILE = fileURLToPath(new URL('../../../../data/wikidata/attractions.json', import.meta.url));

const entrySchema = z.object({
  id: z.string().regex(/^Q\d+$/, 'id must be a Wikidata QID'),
  name: z.string().trim().min(1),
  category: z.string().refine((value) => getCategory(value) !== undefined, 'unknown category'),
  lat: z.number(),
  lng: z.number(),
  website: z.string().url().optional(),
  image: z.string().min(1).optional(),
});

type Entry = z.infer<typeof entrySchema>;

const wikidataUrl = (id: string) => `https://www.wikidata.org/wiki/${id}`;

function attributesOf(entry: Entry): Record<string, unknown> {
  const attributes: Record<string, unknown> = { wikidata: entry.id };

  if (entry.website) attributes.website = entry.website;
  if (entry.image) attributes.wikimedia_commons = entry.image;

  return attributes;
}

function toRecord(entry: Entry): SourceRecord {
  return {
    sourceId: entry.id,
    name: entry.name,
    category: entry.category,
    location: { lat: entry.lat, lng: entry.lng },
    attributes: attributesOf(entry),
    license: 'CC0-1.0',
    url: wikidataUrl(entry.id),
    raw: entry,
  };
}

async function readEntries(): Promise<SourceRecord[]> {
  const entries = z.array(entrySchema).parse(JSON.parse(await readFile(DATA_FILE, 'utf8')));

  return entries.map(toRecord);
}

export default defineSource({
  id: 'wikidata',
  name: 'wikidata-attractions',
  description: 'Tourist attractions, heritage sites, parks, museums and beaches from Wikidata (CC0)',
  license: 'CC0-1.0',
  baseConfidence: 0.5,
  holdBackWithin: 60,
  fetch: readEntries,
});
