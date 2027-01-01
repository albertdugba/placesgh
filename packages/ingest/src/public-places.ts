import { type AddressBounds, type Db, type LngLat, placeSources, places } from '@placesgh/db';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { assignAreas } from './areas/assign';
import publicPlaces from './data/public-places-2027-01.json' with { type: 'json' };
import type { Source, SourceRecord } from './define-source';
import osmCommunityServices from './sources/osm-community-services';
import type { Task, TaskResult } from './task';
import { type UpsertResult, upsertRecord } from './upsert';

type ReviewedPlace = Omit<SourceRecord, 'digitalAddress'> & {
  digitalAddress: string;
  digitalAddressCenter: LngLat;
  bounds: AddressBounds;
};

const ADDRESSES_CHECKED_AT = new Date('2026-12-31');

const source: Source = { ...osmCommunityServices, addressSource: 'coordinate' };

export const reviewedPlaces: ReviewedPlace[] = publicPlaces.places;

const toRecord = ({ digitalAddressCenter, bounds, ...place }: ReviewedPlace): SourceRecord => ({
  ...place,
  addressVerifiedAt: ADDRESSES_CHECKED_AT,
  url: `https://www.openstreetmap.org/${place.sourceId}`,
});

async function saveAddressCell(db: Db, { sourceId, digitalAddress, digitalAddressCenter, bounds }: ReviewedPlace) {
  const linked = db
    .select({ id: placeSources.placeId })
    .from(placeSources)
    .where(and(eq(placeSources.source, source.id), eq(placeSources.sourceId, sourceId)));

  await db
    .update(places)
    .set({ digitalAddressCenter, bounds })
    .where(and(inArray(places.id, linked), eq(places.digitalAddress, digitalAddress), isNull(places.bounds)));
}

function importPlace(db: Db, place: ReviewedPlace): Promise<UpsertResult> {
  return db.transaction(async (tx) => {
    const outcome = await upsertRecord(tx as unknown as Db, source, toRecord(place));
    await saveAddressCell(tx as unknown as Db, place);

    return outcome;
  });
}

async function run(db: Db): Promise<TaskResult> {
  const counts: Record<UpsertResult, number> = { added: 0, matched: 0, updated: 0, unchanged: 0, held_back: 0 };

  for (const place of reviewedPlaces) counts[await importPlace(db, place)]++;

  return { ...counts, ...(await assignAreas(db)) };
}

export const publicPlacesTask: Task = { description: 'Reviewed water points, wells, recycling and other places (January 2027)', run };
