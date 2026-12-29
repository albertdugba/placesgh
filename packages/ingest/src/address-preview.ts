import { readFileSync } from 'node:fs';
import { type AddressCandidate, type AddressState, createDb, decideAddress, normalizeDigitalAddress } from '@placesgh/db';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { item } from './address-input';

const path = process.argv[2];

const inputs = path ? z.array(item).parse(JSON.parse(readFileSync(path, 'utf8'))) : [];

const byId = new Map(inputs.map((x) => [x.id, x]));
if (byId.size !== inputs.length) throw new Error('Duplicate place IDs in candidate file');

const url = process.env.DATABASE_URL;

if (!url) throw new Error('DATABASE_URL required');

const { db, close } = createDb(url, { max: 1, statementTimeoutMs: 30000 });

type Row = {
  id: string;
  name: string;
  address: string | null;
  confidence: number;
  locked: boolean;
  lat: number;
  lng: number;
  status: string;
  osm: string[] | null;
};

async function snapshot() {
  return db.transaction(
    async (tx) => {
      const [mode] = await tx.execute(sql`show transaction_read_only`);
      if (mode?.transaction_read_only !== 'on') throw new Error('Read-only mode required');
      const [check] = await tx.execute(sql`
        SELECT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'places'
            AND column_name = 'digital_address_confidence'
        ) AS migrated
      `);

      const metadata = check?.migrated
        ? sql`p.digital_address_confidence AS confidence, p.digital_address_locked AS locked`
        : sql`0 AS confidence, false AS locked`;

      return tx.execute<Row>(sql`
        SELECT p.id, p.name, p.status, p.digital_address AS address, ${metadata},
               ST_Y(p.location::geometry) AS lat, ST_X(p.location::geometry) AS lng, s.osm
        FROM places p
        LEFT JOIN (
          SELECT place_id, array_agg(DISTINCT raw->>'addr:ghanapostgps') AS osm
          FROM place_sources
          WHERE source = 'osm' AND raw ? 'addr:ghanapostgps'
          GROUP BY place_id
        ) s ON p.id = s.place_id
        ORDER BY p.id
      `);
    },
    { accessMode: 'read only', isolationLevel: 'repeatable read' },
  );
}

function proposal(row: Row): AddressCandidate | undefined {
  const input = byId.get(row.id);
  if (input) return input;

  const codes = [...new Set((row.osm ?? []).map((x) => normalizeDigitalAddress(x?.replace(/\s+/g, ''))).filter(Boolean))];
  const address = codes[0];
  if (address) return { address, source: 'osm', conflict: codes.length > 1 ? 'multiple_osm_addresses' : undefined };
}

function preview(row: Row) {
  const candidate = proposal(row);
  if (!candidate) return;

  const current: AddressState = { ...row, location: { lat: row.lat, lng: row.lng } };
  const decision = decideAddress(current, candidate);

  return {
    id: row.id,
    name: row.name,
    previous: row.address,
    source: candidate.source,
    expected: {
      address: row.address,
      confidence: row.confidence,
      locked: row.locked,
      location: current.location,
      status: row.status,
    },
    candidate: { ...candidate, id: row.id },
    ...decision,
  };
}

try {
  const rows = await snapshot();
  const results = rows.flatMap((r) => preview(r) ?? []);
  const present = new Set(rows.map((r) => r.id));
  const missing = inputs.filter((r) => !present.has(r.id)).map((x) => x.id);
  const counts: Record<string, number> = {};
  for (const r of results) counts[r.action] = (counts[r.action] ?? 0) + 1;
  console.log(
    JSON.stringify({ readOnly: true, places: rows.length, stored: rows.filter((r) => r.address).length, missing, counts, results }),
  );
} finally {
  await close();
}
