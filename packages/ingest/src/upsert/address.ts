import { type AddressSource, applyAddress } from '@placesgh/db';
import type { Source, SourceRecord } from '../define-source';
import type { Tx } from './tx';

type AddressImport = { source: Source; record: SourceRecord; placeId: string };

export async function importAddress(tx: Tx, { source, record, placeId }: AddressImport) {
  if (!record.digitalAddress) return;
  const origin: AddressSource =
    source.addressSource ?? (source.id === 'osm' ? 'osm' : source.id === 'community' ? 'community' : 'unknown');
  return applyAddress(tx, placeId, {
    source: origin,
    address: record.digitalAddress,
    location: record.location,
    verifiedAt: record.addressVerifiedAt,
  });
}
