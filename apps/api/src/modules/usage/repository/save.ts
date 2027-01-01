import { apiEmptySearches, apiSources, apiUsage, apiVisitors } from '@placesgh/db';
import { sql } from 'drizzle-orm';
import { db } from '../../../lib/db';
import type { UsageTotal } from '../counter';
import type { EmptySearchTotal } from '../empty-searches';
import type { SourceTotal } from '../sources';
import type { VisitorTotal } from '../visitors';

const KEEP_VISITORS_DAYS = 90;
const KEEP_SOURCES_DAYS = 90;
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

export async function addSources(totals: SourceTotal[]) {
  await db
    .insert(apiSources)
    .values(totals)
    .onConflictDoUpdate({
      target: [apiSources.day, apiSources.userId, apiSources.source, apiSources.country],
      set: {
        requests: sql`${apiSources.requests} + excluded.requests`,
        lastAt: sql`greatest(${apiSources.lastAt}, excluded.last_at)`,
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

export async function forgetOldSources() {
  await db.execute(sql`DELETE FROM api_sources WHERE day <= (now() AT TIME ZONE 'UTC')::date - ${KEEP_SOURCES_DAYS}::int`);
}
