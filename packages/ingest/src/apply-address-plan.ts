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
    source: z.string(),
    confidence: z.number(),
    locked: z.boolean(),
    status: z.string(),
    location: z.object({ lat: z.number(), lng: z.number() }),
  }),
});
const plan = z
  .object({ readOnly: z.literal(true), missing: z.array(z.string()).max(0), results: z.array(entry) })
  .parse(JSON.parse(readFileSync(path, 'utf8')));
if (new Set(plan.results.map((r) => r.id)).size !== plan.results.length) throw new Error('Duplicate plan entries');
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL required');
const { db, close } = createDb(url, { max: 1 });
try {
  await db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL lock_timeout='2s'`);
    for (const r of plan.results) {
      if (r.action === 'keep' || r.action === 'reject') continue;
      const [p] = await tx.select().from(places).where(eq(places.id, r.id)).for('update');
      const x = r.expected;
      if (
        !p ||
        r.id !== r.candidate.id ||
        p.digitalAddress !== x.address ||
        p.digitalAddressSource !== x.source ||
        p.digitalAddressConfidence !== x.confidence ||
        p.digitalAddressLocked !== x.locked ||
        p.status !== x.status ||
        p.location.lat !== x.location.lat ||
        p.location.lng !== x.location.lng
      )
        throw Error(`Stale plan for ${r.id}`);
      const result = await applyAddress(tx, r.id, r.candidate);
      if (result.action !== r.action || result.address !== r.address || result.score !== r.score || result.reason !== r.reason)
        throw Error(`Decision changed for ${r.id}`);
    }
  });
  console.log('Reviewed plan committed');
} finally {
  await close();
}
