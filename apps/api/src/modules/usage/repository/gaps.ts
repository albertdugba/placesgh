import { sql } from 'drizzle-orm';
import { db } from '../../../lib/db';
import type { SearchedBy } from '../empty-searches';
import { isoTime } from './iso-time';

const MAX_EMPTY_SEARCHES = 50;

export async function emptySearches(since: string) {
  return db.execute<{
    categories: string;
    district: string | null;
    region: string | null;
    searched_by: SearchedBy;
    searches: number;
    last_at: string;
  }>(sql`
    SELECT
      e.categories, e.searched_by, d.name AS district, r.name AS region,
      sum(e.searches)::int AS searches,
      ${isoTime(sql`max(e.last_at) AT TIME ZONE 'UTC'`)} AS last_at
    FROM api_empty_searches e
    LEFT JOIN admin_areas d ON d.id = e.district_id
    LEFT JOIN admin_areas r ON r.id = coalesce(nullif(e.region_id, ''), d.parent_id)
    WHERE e.day >= (${since}::timestamptz AT TIME ZONE 'UTC')::date
    GROUP BY e.categories, e.searched_by, e.region_id, e.district_id, d.name, r.name
    ORDER BY searches DESC, last_at DESC
    LIMIT ${MAX_EMPTY_SEARCHES}`);
}

export async function reviewQueue() {
  const [row] = await db.execute<{ suggestions: number; reports: number; oldest_at: string | null }>(sql`
    WITH waiting AS (
      SELECT 'suggestion' AS kind, created_at FROM place_suggestions WHERE status = 'pending'
      UNION ALL
      SELECT 'report', created_at FROM place_reports WHERE status = 'pending'
    )
    SELECT
      (count(*) FILTER (WHERE kind = 'suggestion'))::int AS suggestions,
      (count(*) FILTER (WHERE kind = 'report'))::int AS reports,
      ${isoTime(sql`min(created_at) AT TIME ZONE 'UTC'`)} AS oldest_at
    FROM waiting`);

  return row!;
}
