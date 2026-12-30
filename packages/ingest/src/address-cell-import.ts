import { readFileSync } from 'node:fs';
import { createDb, normalizeDigitalAddress, places } from '@placesgh/db';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { type AddressCell, containsPin, parseCell } from './address-cell';

const entry = z.object({ code: z.string(), cell: z.unknown() });

function readCells(paths: string[]) {
  const cells = new Map<string, AddressCell | null>();
  for (const path of paths) {
    for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
      if (!line.trim()) continue;
      const row = entry.parse(JSON.parse(line));
      const code = normalizeDigitalAddress(row.code);
      if (!code) throw new Error('Invalid lookup key');

      const value = parseCell(code, row.cell);
      const previous = cells.get(code);
      cells.set(code, previous === undefined || JSON.stringify(previous) === JSON.stringify(value) ? value : null);
    }
  }
  return cells;
}

const [mode, ...paths] = process.argv.slice(2);
if (!paths.length || !['preview', 'apply-reviewed'].includes(mode ?? ''))
  throw new Error('Expected preview or apply-reviewed and saved JSONL files');
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL required');

const cells = readCells(paths);
const apply = mode === 'apply-reviewed';
const { db, close } = createDb(url, { max: 1, statementTimeoutMs: 30000 });

try {
  const summary = await db.transaction(
    async (tx) => {
      const rows = await tx
        .select({
          id: places.id,
          code: places.digitalAddress,
          pin: places.location,
          locked: places.digitalAddressLocked,
          center: places.digitalAddressCenter,
          bounds: places.bounds,
        })
        .from(places)
        .where(sql`${places.status} = 'active'`);
      const counts = { missingAddress: 0, pending: 0, invalidOrAmbiguous: 0, outside: 0, locked: 0, existing: 0 };
      const plan = [];

      for (const row of rows) {
        if (!row.code) {
          counts.missingAddress++;
          continue;
        }
        if (row.locked) {
          counts.locked++;
          continue;
        }
        if (row.center || row.bounds) {
          counts.existing++;
          continue;
        }

        const cell = cells.get(row.code);
        if (cell === undefined) {
          counts.pending++;
          continue;
        }
        if (!cell) {
          counts.invalidOrAmbiguous++;
          continue;
        }
        if (!containsPin(cell.bounds, row.pin)) {
          counts.outside++;
          continue;
        }
        plan.push({ id: row.id, ...cell });
      }

      let written = 0;
      if (apply && plan.length) {
        await tx.execute(sql`SET LOCAL lock_timeout = '3s'`);
        const changed = await tx.execute(sql`
        UPDATE places p
        SET digital_address_center = x.center, bounds = x.bounds, updated_at = now()
        FROM jsonb_to_recordset(${JSON.stringify(plan)}::jsonb)
          AS x(id text, code text, center jsonb, bounds jsonb)
        WHERE p.id = x.id AND p.digital_address = x.code AND p.status = 'active'
          AND NOT p.digital_address_locked AND p.digital_address_center IS NULL AND p.bounds IS NULL
        RETURNING p.id
      `);
        written = changed.length;
        if (written !== plan.length) throw new Error('Changed place data. Review the preview again.');
      }

      return { active: rows.length, ...counts, eligible: plan.length, written };
    },
    { accessMode: apply ? 'read write' : 'read only', isolationLevel: 'repeatable read' },
  );
  console.log(JSON.stringify(summary));
} finally {
  await close();
}
