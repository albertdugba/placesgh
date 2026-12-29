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
  source: string;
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
      const [check] = await tx.execute(
        sql`select exists(select from information_schema.columns where table_schema='public' and table_name='places' and column_name='digital_address_source') as migrated`,
      );
      const meta = check?.migrated
        ? sql`p.digital_address_source as source,p.digital_address_confidence as confidence,p.digital_address_locked as locked`
        : sql`'unknown' as source,0 as confidence,false as locked`;
      return tx.execute<Row>(sql`select p.id,p.name,p.status,p.digital_address as address,${meta},
 st_y(p.location::geometry) lat,st_x(p.location::geometry) lng,s.osm from places p
 left join (select place_id,array_agg(distinct raw->>'addr:ghanapostgps') as osm from place_sources where source='osm' and raw ? 'addr:ghanapostgps' group by place_id) s on p.id=s.place_id order by p.id`);
    },
    { accessMode: 'read only', isolationLevel: 'repeatable read' },
  );
}
function proposal(row: Row): AddressCandidate | undefined {
  const input = byId.get(row.id);
  const codes = [...new Set((row.osm ?? []).map((x) => normalizeDigitalAddress(x?.replace(/\s+/g, ''))).filter(Boolean))];
  if (input) return input;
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
      source: row.source,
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
