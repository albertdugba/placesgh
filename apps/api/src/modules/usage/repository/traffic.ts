import { sql } from 'drizzle-orm';
import { db } from '../../../lib/db';

export async function summary() {
  const [row] = await db.execute<{ today: number; week: number; month: number; counting_since: Date | string | null }>(sql`
    SELECT
      coalesce(sum(requests) FILTER (WHERE hour >= date_trunc('day', now(), 'UTC')), 0)::int AS today,
      coalesce(sum(requests) FILTER (WHERE hour >= date_trunc('day', now(), 'UTC') - interval '6 days'), 0)::int AS week,
      coalesce(sum(requests), 0)::int AS month,
      (SELECT min(hour) FROM api_usage) AS counting_since
    FROM api_usage WHERE hour >= date_trunc('day', now(), 'UTC') - interval '29 days'`);

  return row!;
}

export async function daily(since: string) {
  return db.execute<{ day: string; requests: number }>(sql`
    SELECT to_char(day, 'YYYY-MM-DD') AS day, coalesce(sum(requests), 0)::int AS requests
    FROM generate_series(${since}::timestamptz AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC', interval '1 day') AS day
    LEFT JOIN api_usage ON hour >= day AT TIME ZONE 'UTC' AND hour < (day + interval '1 day') AT TIME ZONE 'UTC'
    GROUP BY day ORDER BY day`);
}

export async function callers(since: string) {
  return db.execute<{ caller: string; requests: number }>(sql`
    SELECT CASE WHEN key_id IN ('none', 'website', 'demo') THEN key_id ELSE 'key' END AS caller, sum(requests)::int AS requests
    FROM api_usage WHERE hour >= ${since}::timestamptz
    GROUP BY caller ORDER BY requests DESC`);
}

export async function endpoints(since: string) {
  return db.execute<{ route: string; requests: number; average_ms: number; failed: number }>(sql`
    SELECT
      route,
      sum(requests)::int AS requests,
      round(sum(total_ms)::numeric / sum(requests))::int AS average_ms,
      coalesce(sum(requests) FILTER (WHERE status >= 400), 0)::int AS failed
    FROM api_usage WHERE hour >= ${since}::timestamptz
    GROUP BY route ORDER BY requests DESC`);
}

export async function failures(since: string) {
  return db.execute<{ status: number; requests: number }>(sql`
    SELECT status, sum(requests)::int AS requests
    FROM api_usage WHERE hour >= ${since}::timestamptz AND status >= 400
    GROUP BY status ORDER BY requests DESC`);
}
