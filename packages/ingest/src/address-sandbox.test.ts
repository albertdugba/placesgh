import { strict as assert } from 'node:assert';
import { applyAddress, createDb, placeAddressHistory, placeAddressReview, places } from '@placesgh/db';
import { eq } from 'drizzle-orm';
import { test } from 'vitest';

const url = process.env.ADDRESS_TEST_DATABASE_URL;

test.skipIf(!url)('isolated PostGIS: priority, duplicate reviews, locked updates, and atomic history', async () => {
  if (!url || new URL(url).hostname !== '127.0.0.1' || url === process.env.DATABASE_URL)
    throw Error('Requires an isolated test database');
  const { db, close } = createDb(url);
  const id = `address-test-${crypto.randomUUID()}`;
  const location = { lat: 5.55, lng: -0.12 };
  const candidate = { address: 'GA-123-4567', source: 'osm' as const, location };
  const abort = new Error('intentional rollback');
  try {
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.insert(places).values({ id, name: 'Test', category: 'religion.church', location });
        assert.equal((await applyAddress(tx, id, candidate)).action, 'fill');
        assert.equal((await applyAddress(tx, id, candidate)).action, 'keep');
        const strong = { ...candidate, address: 'GA-124-9876', source: 'official' as const, verifiedAt: new Date() };
        for (let i = 0; i < 2; i++) assert.equal((await applyAddress(tx, id, { ...strong, distanceM: 51 })).action, 'review');
        assert.equal((await tx.select().from(placeAddressReview).where(eq(placeAddressReview.placeId, id))).length, 1);
        assert.equal((await applyAddress(tx, id, strong)).action, 'replace');
        assert.equal((await tx.select().from(placeAddressReview).where(eq(placeAddressReview.placeId, id))).length, 0);
        const history = await tx
          .select()
          .from(placeAddressHistory)
          .where(eq(placeAddressHistory.placeId, id))
          .orderBy(placeAddressHistory.id);
        assert.deepEqual(
          history.map((r) => [r.previousAddress, r.newAddress]),
          [
            [null, candidate.address],
            [candidate.address, strong.address],
          ],
        );
        assert.deepEqual(
          history.map(({ previousSource, source }) => [previousSource, source]),
          [
            ['unknown', 'osm'],
            ['osm', 'official'],
          ],
        );

        await tx.update(places).set({ digitalAddressLocked: true }).where(eq(places.id, id));
        assert.equal((await applyAddress(tx, id, candidate)).reason, 'locked');
        await assert.rejects(
          tx.transaction(async (inner) => {
            await inner.update(places).set({ digitalAddress: 'GA-321-9876', digitalAddressConfidence: 100 }).where(eq(places.id, id));
          }),
        );
        throw abort;
      }),
      (err) => err === abort,
    );
    assert.equal((await db.select().from(placeAddressHistory).where(eq(placeAddressHistory.placeId, id))).length, 0);
    assert.equal((await db.select().from(places).where(eq(places.id, id))).length, 0);
  } finally {
    await close();
  }
});
