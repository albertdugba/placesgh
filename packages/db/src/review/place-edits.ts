// Changes a reviewer makes by hand, shared by the review tools.
import { eq, sql } from 'drizzle-orm';
import { type AddressSource, addressScores, applyAddress } from '../address-policy';
import { nearestLocalityId, nearestNeighbourhoodId } from '../areas';
import { places } from '../schema';
import type { Tx } from './tx';

// The same rules every import uses.
export async function assignAreas(tx: Tx, placeId: string) {
  await tx.execute(sql`
    UPDATE places p SET district_id = d.id, region_id = d.parent_id
    FROM admin_areas d
    WHERE p.id = ${placeId} AND d.level = 'district' AND d.valid_to IS NULL
      AND ST_Covers(d.boundary::geometry, p.location::geometry)`);

  await tx.execute(sql`
    UPDATE places p SET locality_id = ${nearestLocalityId(sql`p.location`)},
      neighbourhood_id = ${nearestNeighbourhoodId(sql`p.location`)}
    WHERE p.id = ${placeId}`);
}

// One place listed twice: the kept one takes the other's names, attributes,
// address and sources, and everything that pointed at it.
export async function mergePlaces(tx: Tx, keep: string, drop: string) {
  await mergeAddress(tx, keep, drop);
  await tx.execute(sql`
    UPDATE places k SET
      alt_names = (SELECT coalesce(array_agg(DISTINCT n), '{}') FROM unnest(k.alt_names || d.alt_names || ARRAY[d.name]) n WHERE n <> k.name),
      attributes = d.attributes || k.attributes,
      confidence = greatest(k.confidence, d.confidence),
      updated_at = now()
    FROM places d WHERE k.id = ${keep} AND d.id = ${drop}`);

  await tx.execute(sql`UPDATE place_sources SET place_id = ${keep} WHERE place_id = ${drop}`);
  await tx.execute(sql`UPDATE place_suggestions SET place_id = ${keep} WHERE place_id = ${drop}`);
  await tx.execute(sql`UPDATE place_reports SET place_id = ${keep} WHERE place_id = ${drop}`);
  await tx.execute(sql`DELETE FROM places WHERE id = ${drop}`);
}

async function mergeAddress(tx: Tx, keep: string, drop: string) {
  const [from] = await tx.select().from(places).where(eq(places.id, drop)).for('update');
  if (!from?.digitalAddress) return;
  if (from.digitalAddressLocked) throw new Error('Review locked address before merging');
  const source = from.digitalAddressSource;
  if (!Object.hasOwn(addressScores, source) || source === 'unknown') {
    const [target] = await tx.select({ address: places.digitalAddress }).from(places).where(eq(places.id, keep)).for('update');
    if (target?.address === from.digitalAddress) return;
    throw new Error('Review unclassified address before merging');
  }
  const result = await applyAddress(tx, keep, {
    address: from.digitalAddress,
    source: source as AddressSource,
    verifiedAt: from.digitalAddressVerifiedAt ?? undefined,
    location: from.location,
  });
  if (result.action === 'reject' || result.reason === 'locked') throw new Error('Review address before merging');
}
