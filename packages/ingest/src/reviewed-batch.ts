import { readFileSync } from 'node:fs';
import {
  addressScores,
  type Db,
  nearestLocalityId,
  nearestNeighbourhoodId,
  normalizeDigitalAddress,
  placeSources,
  places,
} from '@placesgh/db';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { containsPin } from './address-cell';
import type { Task } from './task';
import type { Tx } from './upsert/tx';
import { validate } from './validate';

const point = z.object({ lat: z.number(), lng: z.number() });
const rowSchema = z
  .object({
    id: z.string().regex(/^gh_pl_[0-9a-z]{12}$/),
    source: z.enum(['osm', 'overture', 'nia']),
    sourceId: z.string().min(1),
    license: z.string().min(1),
    url: z.url(),
    name: z.string().min(1),
    altNames: z.array(z.string()),
    category: z.string(),
    location: point,
    attributes: z.record(z.string(), z.unknown()),
    digitalAddress: z.string(),
    digitalAddressCenter: point,
    bounds: z.object({ north: z.number(), south: z.number(), east: z.number(), west: z.number() }),
  })
  .strict();

export type ReviewedRow = z.infer<typeof rowSchema>;

export function readBatch() {
  const file = new URL('./data/reviewed-2027-01.jsonl', import.meta.url);
  const rows = readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map((line) => rowSchema.parse(JSON.parse(line)));
  if (rows.length !== 2118) throw new Error('Incomplete January 2027 batch');
  checkRows(rows);
  return rows;
}

export function checkRows(rows: ReviewedRow[]) {
  const seen = new Set<string>();
  for (const row of rows) {
    const { bounds: b, digitalAddressCenter: c, digitalAddress: code } = row;
    const error = validate(row);
    if (error) throw new Error(`${row.id} ${error}`);
    if (
      normalizeDigitalAddress(code) !== code ||
      !containsPin(b, row.location) ||
      !(b.south < c.lat && c.lat < b.north && b.west < c.lng && c.lng < b.east) ||
      b.north - b.south > 0.0001 ||
      b.east - b.west > 0.0001
    )
      throw new Error(`Invalid address cell for ${row.id}`);
    for (const key of [row.id, code, `${row.source}:${row.sourceId}`]) {
      if (seen.has(key)) throw new Error(`Duplicate batch key ${key}`);
      seen.add(key);
    }
  }
}

// Apply the same screen in the read-only preview and immediately before insertion.
async function screen(tx: Tx, rows: ReviewedRow[]) {
  const inputs = rows.map(({ id, name, category, location, digitalAddress, source, sourceId }) => ({
    id,
    name,
    category,
    ...location,
    address: digitalAddress,
    source,
    sid: sourceId,
  }));
  return tx.execute<{ id: string; decision: 'add' | 'existing' | 'conflict' }>(sql`
    WITH candidates AS MATERIALIZED (
      SELECT r.*, ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography AS pin
      FROM jsonb_to_recordset(${JSON.stringify(inputs)}::jsonb) AS r(
        id text, name text, category text, lng float8, lat float8, address text, source text, sid text
      )
    )
    SELECT c.id, CASE
      WHEN s.place_id IS NOT NULL THEN 'existing'
      WHEN p.id IS NOT NULL OR a.code IS NOT NULL OR EXISTS (
        SELECT 1 FROM places nearby
        WHERE ST_DWithin(nearby.location, c.pin, 210) AND (
          ST_DWithin(nearby.location, c.pin, 5)
          OR (split_part(nearby.category, '.', 1) = split_part(c.category, '.', 1)
              AND ST_DWithin(nearby.location, c.pin, 30))
          OR (c.category = 'government.nia' AND nearby.category = 'government.office'
              AND ST_DWithin(nearby.location, c.pin, 100))
          OR lower(nearby.name) = lower(c.name)
        )
      ) THEN 'conflict'
      ELSE 'add'
    END AS decision
    FROM candidates c
    LEFT JOIN place_sources s ON s.source = c.source AND s.source_id = c.sid
    LEFT JOIN places p ON p.id = c.id
    LEFT JOIN (
      SELECT DISTINCT upper(replace(digital_address, '-', '')) AS code
      FROM places WHERE digital_address IS NOT NULL
    ) a ON a.code = replace(c.address, '-', '')
  `);
}

async function insertBatch(tx: Tx, rows: ReviewedRow[]) {
  for (let offset = 0; offset < rows.length; offset += 100) {
    const chunk = rows.slice(offset, offset + 100);
    await tx.insert(places).values(
      chunk.map(({ id, name, altNames, category, location, attributes, digitalAddress, digitalAddressCenter, bounds, source }) => ({
        id,
        name,
        altNames,
        category,
        location,
        attributes,
        digitalAddress,
        digitalAddressCenter,
        bounds,
        digitalAddressConfidence: addressScores.coordinate,
        confidence: source === 'overture' ? 0.45 : 0.5,
      })),
    );
    await tx
      .insert(placeSources)
      .values(chunk.map(({ id, source, sourceId, license, url }) => ({ placeId: id, source, sourceId, license, url })));
  }
  // Resolve local area IDs on this database. Never reassign pre-existing places.
  const ids = JSON.stringify(rows.map((r) => r.id));
  await tx.execute(sql`
    UPDATE places p SET
      (district_id, region_id) = (
        SELECT d.id, d.parent_id FROM admin_areas d
        WHERE d.level = 'district' AND d.valid_to IS NULL
          AND ST_Covers(d.boundary::geometry, p.location::geometry)
        ORDER BY d.id LIMIT 1
      ),
      locality_id = ${nearestLocalityId(sql`p.location`)},
      neighbourhood_id = ${nearestNeighbourhoodId(sql`p.location`)}
    WHERE p.id IN (SELECT jsonb_array_elements_text(${ids}::jsonb))
  `);
}

export async function runReviewedBatch(db: Db, preview: boolean) {
  const rows = readBatch();
  return db.transaction(async (tx) => {
    if (preview) await tx.execute(sql`SET TRANSACTION READ ONLY`);
    else {
      // Keep concurrent writers out between screening and insertion. API reads can continue.
      await tx.execute(sql`SET LOCAL lock_timeout='3s'`);
      await tx.execute(sql`LOCK TABLE places,place_sources IN SHARE ROW EXCLUSIVE MODE`);
    }
    const results = await screen(tx, rows);
    const selected = new Set(results.filter((r) => r.decision === 'add').map((r) => r.id));
    const rejected = results.filter((r) => r.decision === 'conflict');
    if (rejected.length)
      console.warn(
        'Skipped conflicting place IDs',
        rejected.map((r) => r.id),
      );
    if (!preview && selected.size)
      await insertBatch(
        tx,
        rows.filter((r) => selected.has(r.id)),
      );
    return { added: selected.size, unchanged: results.filter((r) => r.decision === 'existing').length, rejected: rejected.length };
  });
}

export const reviewedBatchTask: Task = {
  description: 'January 2027 reviewed places and digital address cells (insert only)',
  run: (db) => runReviewedBatch(db, false),
};
