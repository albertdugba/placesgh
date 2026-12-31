// Toilets for the toilet finder page, sorted by who can use them.
import { sql } from 'drizzle-orm';
import { db } from './db';

type Tags = Record<string, string | undefined>;

type Row = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  neighbourhood: string | null;
  locality: string | null;
  district: string;
  region_id: string;
  digital_address: string | null;
  verification: string;
  attributes: Tags;
  tags: Tags;
};

const CLOSED_TO_VISITORS = new Set([
  'private',
  'no',
  'students',
  'permit',
  'restricted',
  'staff',
  'employees',
  'residents',
  'members',
]);
const OPEN_TO_ALL = ['yes', 'permissive', 'public'];
const CHECKED = ['field_verified', 'official'];
const PUBLIC_NAME = /\b(public|community)\b/i;
const NAMELESS = /^(public |general |community )?(toilets?|latrines?|washroom|wash room|kvip)$/i;
const KEPT_FACTS = [
  'toilets:disposal',
  'toilets:handwashing',
  'fee',
  'charge',
  'wheelchair',
  'opening_hours',
  'survey_year',
  'survey_type',
  'toilets:position',
  'male',
  'female',
  'unisex',
  'changing_table',
  'baby_washing',
  'drinking_water',
  'operator',
  'description',
  'wheelchair:description',
  'toilets:wheelchair',
  'toilets:paper',
  'toilets:soap',
  'toilets:menstrual_products',
  'payment:cash',
  'payment:mobile_money',
  'check_date',
];

function loadToilets() {
  return db.execute<Row>(sql`
    SELECT p.id, p.name, ST_Y(p.location::geometry) AS lat, ST_X(p.location::geometry) AS lng,
      nb.name AS neighbourhood, lc.name AS locality, coalesce(d.name, p.region_id, 'Ghana') AS district, p.region_id, p.digital_address, p.verification, p.attributes,
      coalesce((SELECT s.raw FROM place_sources s WHERE s.place_id = p.id AND s.source = 'osm' LIMIT 1), '{"amenity":"toilets"}'::jsonb || p.attributes) AS tags
    FROM places p
    LEFT JOIN admin_areas d ON d.id = p.district_id
    LEFT JOIN localities lc ON lc.id = p.locality_id
    LEFT JOIN localities nb ON nb.id = p.neighbourhood_id
    WHERE p.status = 'active' AND p.category = 'civic.toilet'
    ORDER BY p.id`);
}

const accessOf = ({ attributes, tags }: Row) =>
  (attributes['toilets:access'] ?? tags['toilets:access'] ?? attributes.access ?? tags.access ?? '').trim().toLowerCase();

const isChecked = ({ verification }: Row) => CHECKED.includes(verification);

/** Only what someone recorded counts as public: an explicit tag, a price to get in, or a sign that says so. */
function whoCanUse(row: Row) {
  const { tags } = row;
  if (accessOf(row) === 'customers') return 'customers';
  if (isChecked(row) || OPEN_TO_ALL.includes(accessOf(row)) || tags.fee === 'yes' || tags.charge || PUBLIC_NAME.test(tags.name ?? ''))
    return 'public';

  return 'unconfirmed';
}

const shortDistrict = (name: string) => name.replace(/ (Municipal|Metropolitan)? ?District$/, '');

function toToilet(row: Row) {
  const town = row.locality ?? shortDistrict(row.district);
  const values = { ...row.tags, ...row.attributes };
  const facts = Object.fromEntries(KEPT_FACTS.filter((key) => values[key] != null).map((key) => [key, values[key]]));

  return {
    id: row.id,
    ...(!NAMELESS.test(row.name) && { name: row.name }),
    lat: Number(row.lat.toFixed(6)),
    lng: Number(row.lng.toFixed(6)),
    area: row.neighbourhood ?? town,
    town,
    region: row.region_id,
    use: whoCanUse(row),
    ...(row.digital_address && { code: row.digital_address }),
    ...(Object.keys(facts).length && { facts }),
  };
}

export async function buildToilets() {
  const rows = await loadToilets();

  // Keep unknown access visible. Visitors can opt into the public-only filter.
  return rows.filter((row) => !CLOSED_TO_VISITORS.has(accessOf(row))).map(toToilet);
}
