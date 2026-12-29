import { readFileSync } from 'node:fs';
import { applyAddress, createDb, places } from '@placesgh/db';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { item } from './address-input';

const [path, confirmation] = process.argv.slice(2);

if (!path || confirmation !== '--apply-reviewed') throw new Error('Requires a reviewed preview JSON and --apply-reviewed');

const entry = z.object({
  id: z.string(),
  candidate: item,
  action: z.enum(['metadata', 'replace', 'review', 'fill', 'keep', 'reject']),
  address: z.string().optional(),
  score: z.number(),
  reason: z.string(),
  expected: z.object({
    address: z.string().nullable(),
    confidence: z.number(),
    locked: z.boolean(),
    status: z.string(),
    location: z.object({ lat: z.number(), lng: z.number() }),
  }),
});

const plan = z
  .object({ readOnly: z.literal(true), missing: z.array(z.string()).max(0), results: z.array(entry) })
  .parse(JSON.parse(readFileSync(path, 'utf8')));
if (new Set(plan.results.map((entry) => entry.id)).size !== plan.results.length) throw new Error('Duplicate plan entries');

const url = process.env.DATABASE_URL;

if (!url) throw new Error('DATABASE_URL required');

const { db, close } = createDb(url, { max: 1 });

try {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL lock_timeout='2s'`);
    for (const entry of plan.results) {
      if (entry.action === 'keep' || entry.action === 'reject') continue;

      const [place] = await tx.select().from(places).where(eq(places.id, entry.id)).for('update');
      const expected = entry.expected;
      if (
        !place ||
        entry.id !== entry.candidate.id ||
        place.digitalAddress !== expected.address ||
        place.digitalAddressConfidence !== expected.confidence ||
        place.digitalAddressLocked !== expected.locked ||
        place.status !== expected.status ||
        place.location.lat !== expected.location.lat ||
        place.location.lng !== expected.location.lng
      ) {
        throw new Error(`Stale plan for ${entry.id}`);
      }

      const result = await applyAddress(tx, entry.id, entry.candidate);
      if (
        result.action !== entry.action ||
        result.address !== entry.address ||
        result.score !== entry.score ||
        result.reason !== entry.reason
      ) {
        throw new Error(`Decision changed for ${entry.id}`);
      }
    }
  });
  console.log('Reviewed plan committed');
} finally {
  await close();
}
