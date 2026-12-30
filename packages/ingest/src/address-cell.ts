import { type AddressBounds, type LngLat, normalizeDigitalAddress } from '@placesgh/db';
import { z } from 'zod';

export type AddressCell = {
  code: string;
  center: LngLat;
  bounds: AddressBounds;
};

const cellSchema = z.object({
  GPSName: z.string(),
  PostCode: z.string(),
  CenterLatitude: z.number(),
  CenterLongitude: z.number(),
  NorthLat: z.number(),
  NorthLong: z.number(),
  SouthLat: z.number(),
  SouthLong: z.number(),
  EastLat: z.number(),
  EastLong: z.number(),
  WestLat: z.number(),
  WestLong: z.number(),
});

export function parseCell(address: string, input: unknown): AddressCell | null {
  const code = normalizeDigitalAddress(address);
  const parsed = cellSchema.safeParse(input);
  if (!code || !parsed.success) return null;

  const cell = parsed.data;
  if (normalizeDigitalAddress(cell.GPSName) !== code || cell.PostCode !== code.slice(0, -5).replaceAll('-', '')) return null;

  const corners = [
    [cell.NorthLat, cell.NorthLong],
    [cell.SouthLat, cell.SouthLong],
    [cell.EastLat, cell.EastLong],
    [cell.WestLat, cell.WestLong],
  ] as const;
  const latitudes = [...new Set(corners.map(([lat]) => lat))];
  const longitudes = [...new Set(corners.map(([, lng]) => lng))];
  if (latitudes.length !== 2 || longitudes.length !== 2 || new Set(corners.map((pair) => pair.join(','))).size !== 4) return null;

  const north = Math.max(...latitudes);
  const south = Math.min(...latitudes);
  const east = Math.max(...longitudes);
  const west = Math.min(...longitudes);
  const center = { lat: cell.CenterLatitude, lng: cell.CenterLongitude };

  if (south < 4.5 || north > 11.5 || west < -3.5 || east > 1.5) return null;
  if (north - south > 0.0001 || east - west > 0.0001) return null;
  if (center.lat <= south || center.lat >= north || center.lng <= west || center.lng >= east) return null;

  return { code, center, bounds: { north, south, east, west } };
}

export function containsPin(bounds: AddressBounds, pin: LngLat) {
  return pin.lat >= bounds.south && pin.lat <= bounds.north && pin.lng >= bounds.west && pin.lng <= bounds.east;
}
