import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { matchedRoutes } from 'hono/route';
import { clientIp } from '../lib/client-ip';
import { clientHash } from '../modules/suggestions/client-hash';
import { countRequest, countVisitor } from '../modules/usage/recorder';
import { fromDemoOrigin } from './require-api-key';

const NO_ROUTE = 'unknown';
const NO_KEY = 'none';

/** The endpoint's pattern, such as /v1/places/:id, so that no place id or search is kept. */
function endpointOf(c: Context): string {
  return matchedRoutes(c).findLast(({ method }) => method !== 'ALL')?.path ?? NO_ROUTE;
}

function callerOf(c: Context) {
  const apiKey = c.get('apiKey');
  if (apiKey) return { keyId: apiKey.id, userId: apiKey.userId };

  const caller = fromDemoOrigin(c) ? 'website' : NO_KEY;
  return { keyId: caller, userId: caller };
}

export const recordUsage = () =>
  createMiddleware(async (c, next) => {
    if (c.req.method === 'OPTIONS') return next();
    const startedAt = performance.now();

    await next();

    const caller = callerOf(c);
    const { status } = c.res;
    countRequest({ ...caller, route: endpointOf(c), status, ms: performance.now() - startedAt });
    if (caller.keyId === NO_KEY) countVisitor({ visitor: clientHash(c), ip: clientIp(c), status });
  });
