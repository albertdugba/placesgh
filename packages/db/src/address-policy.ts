import { and, eq } from 'drizzle-orm';
import { normalizeDigitalAddress } from './digital-address';
import type { Tx } from './review/tx';
import { placeAddressReview, places } from './schema';
import type { LngLat } from './types';

export const addressScores = { unknown: 0, community: 60, osm: 70, coordinate: 85, official: 95, field_verified: 100 } as const;

export type AddressSource = keyof typeof addressScores;

export type AddressState = { address: string | null; confidence: number; locked: boolean; location: LngLat };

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

export function sourceForScore(score: number): AddressSource {
  const sources = Object.keys(addressScores) as AddressSource[];
  return sources.find((source) => addressScores[source] === score) ?? 'unknown';
}

function distanceMetres(a: LngLat, b: LngLat) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lng - b.lng) * rad) / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function decideAddress(current: AddressState, candidate: AddressCandidate) {
  const address = normalizeDigitalAddress(candidate.address);
  const score = addressScores[candidate.source];
  const gap = candidate.location ? distanceMetres(current.location, candidate.location) : null;
  const evidence = [gap, candidate.distanceM].filter((n): n is number => n != null);
  const distanceM = evidence.length ? Math.max(...evidence) : null;
  const decision = (action: Action, reason: string) => ({ action, reason, address, score, distanceM });

  if (current.locked) return decision('keep', 'locked');
  if (!address || !Object.hasOwn(addressScores, candidate.source) || !score) return decision('reject', 'invalid_address_or_source');
  if (evidence.some((n) => !Number.isFinite(n) || n < 0)) return decision('reject', 'invalid_distance');

  if (candidate.provenanceOnly && current.address !== address) return decision('review', 'source_changed');
  if (candidate.conflict) return decision('review', candidate.conflict);
  if (distanceM !== null && distanceM > 50) return decision('review', 'over_50m');

  if (score >= 85 && (!candidate.verifiedAt || !Number.isFinite(candidate.verifiedAt.getTime())))
    return decision('review', 'missing_verification');
  if (candidate.source === 'coordinate' && !candidate.location && !candidate.provenanceOnly) return decision('review', 'missing_pin');

  if (!current.address) return decision('fill', 'empty');
  const same = normalizeDigitalAddress(current.address ?? undefined) === address;
  if (same) return score > current.confidence ? decision('metadata', 'stronger_evidence') : decision('keep', 'unchanged');
  if (sourceForScore(current.confidence) === 'unknown') return decision('review', 'unclassified_existing');
  if (score <= current.confidence) return decision('keep', 'equal_or_lower_priority');
  if (distanceM === null) return decision('review', 'missing_distance');
  return decision('replace', 'higher_priority');
}

export async function applyAddress(tx: Tx, placeId: string, candidate: AddressCandidate) {
  const [current] = await tx
    .select({
      address: places.digitalAddress,
      confidence: places.digitalAddressConfidence,
      locked: places.digitalAddressLocked,
      location: places.location,
    })
    .from(places)
    .where(eq(places.id, placeId))
    .for('update');
  if (!current) throw new Error('Address target missing');

  const decision = decideAddress(current, candidate);
  if (!decision.address) return decision;

  if (decision.action === 'review') {
    const details = { currentAddress: current.address, distanceM: decision.distanceM, reason: decision.reason };
    await tx
      .insert(placeAddressReview)
      .values({ placeId, candidate: decision.address, source: candidate.source, ...details })
      .onConflictDoUpdate({
        target: [placeAddressReview.placeId, placeAddressReview.candidate, placeAddressReview.source],
        set: details,
      });
  }

  if (['fill', 'replace', 'metadata'].includes(decision.action)) {
    await tx
      .update(places)
      .set({
        digitalAddress: decision.address,
        digitalAddressConfidence: decision.score,
        digitalAddressVerifiedAt: candidate.verifiedAt ?? null,
      })
      .where(eq(places.id, placeId));
    await tx
      .delete(placeAddressReview)
      .where(and(eq(placeAddressReview.placeId, placeId), eq(placeAddressReview.candidate, decision.address)));
  }
  return decision;
}
