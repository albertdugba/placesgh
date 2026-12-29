import { and, eq } from 'drizzle-orm';
import { normalizeDigitalAddress } from './digital-address';
import type { Tx } from './review/tx';
import { placeAddressReview, places } from './schema';
import type { LngLat } from './types';

export const addressScores = { unknown: 0, community: 60, osm: 70, coordinate: 85, official: 95, field_verified: 100 } as const;
export type AddressSource = keyof typeof addressScores;
export type AddressState = { address: string | null; source: string; confidence: number; locked: boolean; location: LngLat };
export type AddressCandidate = {
  address: string;
  source: AddressSource;
  location?: LngLat;
  verifiedAt?: Date;
  distanceM?: number;
  conflict?: string;
  provenanceOnly?: boolean;
};
type Action = 'fill' | 'replace' | 'metadata' | 'review' | 'keep' | 'reject';

function distance(a: LngLat, b: LngLat) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lng - b.lng) * rad) / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function decideAddress(current: AddressState, candidate: AddressCandidate) {
  const address = normalizeDigitalAddress(candidate.address);
  const score = addressScores[candidate.source];
  const gap = candidate.location ? distance(current.location, candidate.location) : null;
  const evidence = [gap, candidate.distanceM].filter((n): n is number => n != null);
  const distanceM = evidence.length ? Math.max(...evidence) : null;
  const decision = (action: Action, reason: string) => ({ action, reason, address, score, distanceM });
  if (current.locked) return decision('keep', 'locked');
  if (!address || !Object.hasOwn(addressScores, candidate.source) || !score) return decision('reject', 'invalid_address_or_source');
  if (evidence.some((n) => !Number.isFinite(n) || n < 0)) return decision('reject', 'invalid_distance');
  if (candidate.provenanceOnly && current.address !== address) return decision('review', 'source_changed');
  if (candidate.conflict) return decision('review', candidate.conflict);
  if (distanceM !== null && distanceM > 50) return decision('review', 'over_50m');
  const same = normalizeDigitalAddress(current.address ?? undefined) === address;
  if (score >= 85 && (!candidate.verifiedAt || !Number.isFinite(candidate.verifiedAt.getTime())))
    return decision('review', 'missing_verification');
  if (candidate.source === 'coordinate' && !candidate.location && !candidate.provenanceOnly) return decision('review', 'missing_pin');
  if (!current.address) return decision('fill', 'empty');
  if (same) return score > current.confidence ? decision('metadata', 'stronger_evidence') : decision('keep', 'unchanged');
  if (current.source === 'unknown') return decision('review', 'unclassified_existing');
  if (score <= current.confidence) return decision('keep', 'equal_or_lower_priority');
  if (distanceM === null) return decision('review', 'missing_distance');
  return decision('replace', 'higher_priority');
}

export async function applyAddress(tx: Tx, placeId: string, candidate: AddressCandidate) {
  const [current] = await tx
    .select({
      address: places.digitalAddress,
      source: places.digitalAddressSource,
      confidence: places.digitalAddressConfidence,
      locked: places.digitalAddressLocked,
      location: places.location,
    })
    .from(places)
    .where(eq(places.id, placeId))
    .for('update');
  if (!current) throw new Error('Address target missing');
  const d = decideAddress(current, candidate);
  if (!d.address) return d;
  if (d.action === 'review') {
    const details = { currentAddress: current.address, distanceM: d.distanceM, reason: d.reason };
    await tx
      .insert(placeAddressReview)
      .values({ placeId, candidate: d.address, source: candidate.source, ...details })
      .onConflictDoUpdate({
        target: [placeAddressReview.placeId, placeAddressReview.candidate, placeAddressReview.source],
        set: details,
      });
  }
  if (['fill', 'replace', 'metadata'].includes(d.action)) {
    await tx
      .update(places)
      .set({
        digitalAddress: d.address,
        digitalAddressSource: candidate.source,
        digitalAddressConfidence: d.score,
        digitalAddressVerifiedAt: candidate.verifiedAt ?? null,
      })
      .where(eq(places.id, placeId));
    await tx
      .delete(placeAddressReview)
      .where(and(eq(placeAddressReview.placeId, placeId), eq(placeAddressReview.candidate, d.address)));
  }
  return d;
}
