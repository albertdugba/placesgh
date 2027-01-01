import { sql } from 'drizzle-orm';
import { db } from '../../../lib/db';
import { isoTime } from './iso-time';

const MAX_ACCOUNTS = 200;
const MAX_VISITORS = 50;

export async function people(since: string) {
  const [row] = await db.execute<{ accounts: number; new_accounts: number; keys: number; new_keys: number }>(sql`
    SELECT
      (SELECT count(*)::int FROM "user") AS accounts,
      (SELECT count(*)::int FROM "user" WHERE created_at >= ${since}::timestamptz AT TIME ZONE 'UTC') AS new_accounts,
      (SELECT count(*)::int FROM apikey WHERE enabled) AS keys,
      (SELECT count(*)::int FROM apikey WHERE enabled AND created_at >= ${since}::timestamptz AT TIME ZONE 'UTC') AS new_keys`);

  return row!;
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
      ${isoTime(sql`u.created_at`)} AS joined_at,
      (SELECT count(*)::int FROM apikey WHERE reference_id = u.id AND enabled) AS keys,
      coalesce(sum(a.requests) FILTER (WHERE a.hour >= ${since}::timestamptz), 0)::int AS requests,
      coalesce(sum(a.requests) FILTER (WHERE a.hour >= ${since}::timestamptz AND a.status = 429), 0)::int AS rate_limited,
      ${isoTime(sql`max(a.last_at) AT TIME ZONE 'UTC'`)} AS last_call_at
    FROM "user" u LEFT JOIN api_usage a ON a.user_id = u.id
    GROUP BY u.id ORDER BY requests DESC, u.created_at DESC
    LIMIT ${MAX_ACCOUNTS}`);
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
      ${isoTime(sql`max(last_at) AT TIME ZONE 'UTC'`)} AS last_call_at
    FROM api_visitors WHERE day >= (${since}::timestamptz AT TIME ZONE 'UTC')::date
    GROUP BY api_visitors.visitor ORDER BY requests DESC
    LIMIT ${MAX_VISITORS}`);
}
