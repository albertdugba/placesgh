import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { matchedRoutes } from 'hono/route';
import { clientIp } from '../lib/client-ip';
import { networkAddress } from '../lib/network-address';
import { hashAddress } from '../modules/suggestions/client-hash';
import { countRequest, countVisitor } from '../modules/usage/recorder';
import { fromDemoOrigin } from './require-api-key';

const NO_ROUTE = 'unknown';
const NO_KEY = 'none';

function endpointOf(c: Context): string {
  return matchedRoutes(c).findLast(({ method }) => method !== 'ALL')?.path ?? NO_ROUTE;
}

function callerOf(c: Context) {
  const apiKey = c.get('apiKey');
  if (apiKey) return { keyId: apiKey.id, userId: apiKey.userId };

  const caller = fromDemoOrigin(c) ? 'website' : NO_KEY;
  return { keyId: caller, userId: caller };
}

function recordVisitor(c: Context) {
  const ip = networkAddress(clientIp(c));
  countVisitor({ visitor: hashAddress(ip), ip, status: c.res.status });
}

export const recordUsage = () =>
  createMiddleware(async (c, next) => {
    if (c.req.method === 'OPTIONS') return next();
    const startedAt = performance.now();

    await next();

    const caller = callerOf(c);
    countRequest({ ...caller, route: endpointOf(c), status: c.res.status, ms: performance.now() - startedAt });
    if (caller.keyId === NO_KEY) recordVisitor(c);
  });
