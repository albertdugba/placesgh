import { apiEmptySearches, apiUsage, apiVisitors } from '@placesgh/db';
import { sql } from 'drizzle-orm';
import { db } from '../../lib/db';
import type { UsageTotal } from './counter';
import type { EmptySearchTotal, SearchedBy } from './empty-searches';
import type { VisitorTotal } from './visitors';

const MAX_ACCOUNTS = 200;
const MAX_VISITORS = 50;
const MAX_EMPTY_SEARCHES = 50;
const KEEP_VISITORS_DAYS = 90;
const KEEP_IPS_DAYS = 30;

export async function addUsage(totals: UsageTotal[]) {
  await db
    .insert(apiUsage)
    .values(totals)
    .onConflictDoUpdate({
      target: [apiUsage.hour, apiUsage.keyId, apiUsage.userId, apiUsage.route, apiUsage.status],
      set: {
        requests: sql`${apiUsage.requests} + excluded.requests`,
        totalMs: sql`${apiUsage.totalMs} + excluded.total_ms`,
        lastAt: sql`greatest(${apiUsage.lastAt}, excluded.last_at)`,
      },
    });
}

export async function addVisitors(totals: VisitorTotal[]) {
  await db
    .insert(apiVisitors)
    .values(totals)
    .onConflictDoUpdate({
      target: [apiVisitors.day, apiVisitors.visitor],
      set: {
        requests: sql`${apiVisitors.requests} + excluded.requests`,
        rateLimited: sql`${apiVisitors.rateLimited} + excluded.rate_limited`,
        lastAt: sql`greatest(${apiVisitors.lastAt}, excluded.last_at)`,
      },
    });
}

export async function addEmptySearches(totals: EmptySearchTotal[]) {
  await db
    .insert(apiEmptySearches)
    .values(totals)
    .onConflictDoUpdate({
      target: [
        apiEmptySearches.day,
        apiEmptySearches.categories,
        apiEmptySearches.regionId,
        apiEmptySearches.districtId,
        apiEmptySearches.searchedBy,
      ],
      set: {
        searches: sql`${apiEmptySearches.searches} + excluded.searches`,
        lastAt: sql`greatest(${apiEmptySearches.lastAt}, excluded.last_at)`,
      },
    });
}

export async function forgetOldIps() {
  await db.execute(sql`
    UPDATE api_visitors SET ip = NULL
    WHERE ip IS NOT NULL AND day <= (now() AT TIME ZONE 'UTC')::date - ${KEEP_IPS_DAYS}::int`);
}

export async function forgetOldVisitors() {
  await db.execute(sql`DELETE FROM api_visitors WHERE day <= (now() AT TIME ZONE 'UTC')::date - ${KEEP_VISITORS_DAYS}::int`);
}

export async function summary() {
  const [row] = await db.execute<{ today: number; week: number; month: number; counting_since: Date | string | null }>(sql`
    SELECT
      coalesce(sum(requests) FILTER (WHERE hour >= date_trunc('day', now(), 'UTC')), 0)::int AS today,
      coalesce(sum(requests) FILTER (WHERE hour >= date_trunc('day', now(), 'UTC') - interval '6 days'), 0)::int AS week,
      coalesce(sum(requests) FILTER (WHERE hour >= date_trunc('day', now(), 'UTC') - interval '29 days'), 0)::int AS month,
      min(hour) AS counting_since
    FROM api_usage`);

  return row!;
}

export async function people(since: string) {
  const [row] = await db.execute<{ accounts: number; new_accounts: number; keys: number; new_keys: number }>(sql`
    SELECT
      (SELECT count(*)::int FROM "user") AS accounts,
      (SELECT count(*)::int FROM "user" WHERE created_at >= ${since}::timestamptz AT TIME ZONE 'UTC') AS new_accounts,
      (SELECT count(*)::int FROM apikey WHERE enabled) AS keys,
      (SELECT count(*)::int FROM apikey WHERE enabled AND created_at >= ${since}::timestamptz AT TIME ZONE 'UTC') AS new_keys`);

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

export async function accounts(since: string) {
  return db.execute<{
    id: string;
    name: string;
    email: string;
    joined_at: string;
    keys: number;
    requests: number;
    rate_limited: number;
    last_call_at: string | null;
  }>(sql`
    SELECT
      u.id, u.name, u.email,
      to_char(u.created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS joined_at,
      (SELECT count(*)::int FROM apikey WHERE reference_id = u.id AND enabled) AS keys,
      coalesce(sum(a.requests) FILTER (WHERE a.hour >= ${since}::timestamptz), 0)::int AS requests,
      coalesce(sum(a.requests) FILTER (WHERE a.hour >= ${since}::timestamptz AND a.status = 429), 0)::int AS rate_limited,
      to_char(max(a.last_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS last_call_at
    FROM "user" u LEFT JOIN api_usage a ON a.user_id = u.id
    GROUP BY u.id ORDER BY requests DESC, u.created_at DESC
    LIMIT ${MAX_ACCOUNTS}`);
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

export async function countVisitors(since: string) {
  const [row] = await db.execute<{ total: number; today: number }>(sql`
    SELECT
      count(DISTINCT visitor)::int AS total,
      (count(DISTINCT visitor) FILTER (WHERE day = (now() AT TIME ZONE 'UTC')::date))::int AS today
    FROM api_visitors WHERE day >= (${since}::timestamptz AT TIME ZONE 'UTC')::date`);

  return row!;
}

export async function topVisitors(since: string) {
  return db.execute<{
    visitor: string;
    ip: string | null;
    requests: number;
    rate_limited: number;
    days: number;
    last_call_at: string;
  }>(sql`
    SELECT
      left(visitor, 8) AS visitor,
      max(ip) AS ip,
      sum(requests)::int AS requests,
      sum(rate_limited)::int AS rate_limited,
      count(*)::int AS days,
      to_char(max(last_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS last_call_at
    FROM api_visitors WHERE day >= (${since}::timestamptz AT TIME ZONE 'UTC')::date
    GROUP BY api_visitors.visitor ORDER BY requests DESC
    LIMIT ${MAX_VISITORS}`);
}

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
      to_char(max(e.last_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS last_at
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
      to_char(min(created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS oldest_at
    FROM waiting`);

  return row!;
}
