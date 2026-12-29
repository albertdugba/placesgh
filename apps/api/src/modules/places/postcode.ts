import { places } from '@placesgh/db';
import { sql } from 'drizzle-orm';

export const postcodePattern = /^[A-Z][A-Z0-9](?:-?[A-Z])?-?[0-9]{3,5}$/i;

export const compactPostcode = (value: string) => value.toUpperCase().replaceAll('-', '');

const sourceValue = sql`upper(btrim(src.raw->>'addr:postcode'))`;

const sourceCode = sql`replace(${sourceValue}, '-', '')`;

const sourceFilter = sql`src.source = 'osm' AND src.raw ? 'addr:postcode' AND ${sourceValue} ~ '^[A-Z][A-Z0-9](-?[A-Z])?-?[0-9]{3,5}$'`;

const uniqueCode = sql`min(${sourceCode}) = max(${sourceCode})`;

const addressCode = sql`split_part(${places.digitalAddress}, '-', 1) || split_part(${places.digitalAddress}, '-', 2)`;

export const placePostcode = sql<string | null>`coalesce(${addressCode}, (
  SELECT min(${sourceCode})
  FROM place_sources src
  WHERE src.place_id = ${places.id} AND ${sourceFilter}
  HAVING ${uniqueCode}
))`;

export const matchesPostcode = (postcode: string) => sql`(
  ${addressCode} = ${postcode}
  OR (
    ${places.digitalAddress} IS NULL AND ${places.id} IN (
      SELECT src.place_id
      FROM place_sources src
      WHERE ${sourceFilter}
      GROUP BY src.place_id
      HAVING ${uniqueCode} AND min(${sourceCode}) = ${postcode}
    )
  )
)`;
