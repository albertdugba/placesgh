import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { matchedRoutes } from 'hono/route';
import { clientIp } from '../lib/client-ip';
import { networkAddress } from '../lib/network-address';
import { hashAddress } from '../modules/suggestions/client-hash';
import { locate } from '../modules/usage/locate';
import { countRequest, countSource, countVisitor } from '../modules/usage/recorder';
import { sourceName } from '../modules/usage/source-name';
import { fromDemoOrigin } from './require-api-key';

const NO_ROUTE = 'unknown';
const NO_KEY = 'none';
const OUR_OWN_PAGES = new Set(['website', 'demo']);

function endpointOf(c: Context): string {
  return matchedRoutes(c).findLast(({ method }) => method !== 'ALL')?.path ?? NO_ROUTE;
}

function callerOf(c: Context) {
  const apiKey = c.get('apiKey');
  if (apiKey) return { keyId: apiKey.id, userId: apiKey.userId };

  const caller = fromDemoOrigin(c) ? 'website' : NO_KEY;
  return { keyId: caller, userId: caller };
}

function recordVisitor(c: Context, ip: string) {
  countVisitor({ visitor: hashAddress(ip), ip, status: c.res.status });
}

async function recordSource(c: Context, userId: string, ip: string) {
  const source = sourceName({
    origin: c.req.header('origin'),
    referer: c.req.header('referer'),
    userAgent: c.req.header('user-agent'),
  });
  const { country } = await locate(ip);
  countSource({ userId, source, country: country ?? '' });
}

const logFailure = (error: unknown) => console.error('Counting where a request came from failed.', error);

export const recordUsage = () =>
  createMiddleware(async (c, next) => {
    if (c.req.method === 'OPTIONS') return next();
    const startedAt = performance.now();

    await next();

    const caller = callerOf(c);
    countRequest({ ...caller, route: endpointOf(c), status: c.res.status, ms: performance.now() - startedAt });
    if (OUR_OWN_PAGES.has(caller.keyId)) return;

    const ip = networkAddress(clientIp(c));
    if (caller.keyId === NO_KEY) recordVisitor(c, ip);
    recordSource(c, caller.userId, ip).catch(logFailure);
  });
