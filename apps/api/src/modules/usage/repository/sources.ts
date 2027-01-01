import { sql } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { isoTime } from './iso-time';

const MAX_SOURCES = 100;

export async function sources(since: string) {
  return db.execute<{
    user_id: string;
    account: string | null;
    source: string;
    country: string;
    requests: number;
    last_call_at: string;
  }>(sql`
    SELECT
      s.user_id, u.name AS account, s.source, s.country,
      sum(s.requests)::int AS requests,
      ${isoTime(sql`max(s.last_at) AT TIME ZONE 'UTC'`)} AS last_call_at
    FROM api_sources s LEFT JOIN "user" u ON u.id = s.user_id
    WHERE s.day >= (${since}::timestamptz AT TIME ZONE 'UTC')::date
    GROUP BY s.user_id, u.name, s.source, s.country
    ORDER BY requests DESC, last_call_at DESC
    LIMIT ${MAX_SOURCES}`);
}
