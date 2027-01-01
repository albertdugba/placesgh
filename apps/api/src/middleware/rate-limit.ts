import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { RateLimiterMemory, RateLimiterRedis, RateLimiterRes } from 'rate-limiter-flexible';
import { env } from '../env';
import { clientIp } from '../lib/client-ip';
import { errorBody } from '../lib/errors';
import { redis } from '../lib/redis';
import type { ApiKeyContext, Tier } from './require-api-key';

const MINUTE_S = 60;
const DAY_S = 86_400;
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const WRITES_PER_MINUTE = env.RATE_LIMIT_WRITES_PER_MINUTE;

const PER_MINUTE: Record<Tier | 'keyless', number> = {
  keyless: env.RATE_LIMIT_PER_MINUTE,
  demo: 30,
  free: env.RATE_LIMIT_FREE_PER_MINUTE,
};
const PER_DAY: Record<Tier | 'keyless', number> = {
  keyless: env.RATE_LIMIT_PER_DAY,
  demo: 5_000,
  free: env.RATE_LIMIT_FREE_PER_DAY,
};

function makeLimiter(name: string, points: number, duration: number) {
  const prefix = `rl:${name}`;
  const memory = new RateLimiterMemory({ keyPrefix: prefix, points, duration });
  return redis ? new RateLimiterRedis({ storeClient: redis, keyPrefix: prefix, points, duration, insuranceLimiter: memory }) : memory;
}

type Tiers = Tier | 'keyless';

const perMinute: Record<Tiers, ReturnType<typeof makeLimiter>> = {
  keyless: makeLimiter('m:keyless', PER_MINUTE.keyless, MINUTE_S),
  demo: makeLimiter('m:demo', PER_MINUTE.demo, MINUTE_S),
  free: makeLimiter('m:free', PER_MINUTE.free, MINUTE_S),
};
const perDay: Record<Tiers, ReturnType<typeof makeLimiter>> = {
  keyless: makeLimiter('d:keyless', PER_DAY.keyless, DAY_S),
  demo: makeLimiter('d:demo', PER_DAY.demo, DAY_S),
  free: makeLimiter('d:free', PER_DAY.free, DAY_S),
};
const perMinuteWrites = makeLimiter('w', WRITES_PER_MINUTE, MINUTE_S);

const seconds = (ms: number) => String(Math.ceil(ms / 1000));

function minuteHeaders(points: number, result: RateLimiterRes) {
  return {
    'RateLimit-Limit': String(points),
    'RateLimit-Remaining': String(Math.max(0, result.remainingPoints)),
    'RateLimit-Reset': seconds(result.msBeforeNext),
  };
}

function tooMany(error: unknown): error is RateLimiterRes {
  return error instanceof RateLimiterRes;
}

const userIdentity = (userId: string) => `user:${userId}`;

function identityOf(c: Context, apiKey: ApiKeyContext | undefined): string {
  return apiKey ? userIdentity(apiKey.userId) : `ip:${clientIp(c)}`;
}

/** What a free key allows, shared by all the keys of a person. */
export const FREE_LIMITS = { per_minute: PER_MINUTE.free, per_day: PER_DAY.free };

/** How much of the day's limit a person has used. Their day starts at their first call and lasts 24 hours. */
export async function dailyUse(userId: string): Promise<{ used: number; resets_in_s: number | null }> {
  const current = await perDay.free.get(userIdentity(userId));
  if (!current) return { used: 0, resets_in_s: null };

  return { used: Math.min(current.consumedPoints, PER_DAY.free), resets_in_s: Math.ceil(current.msBeforeNext / 1000) };
}

export const rateLimit = () =>
  createMiddleware(async (c, next) => {
    const apiKey = c.get('apiKey');
    const tier: Tiers = apiKey?.tier ?? 'keyless';
    const identity = identityOf(c, apiKey);

    if (WRITE_METHODS.has(c.req.method)) {
      try {
        await perMinuteWrites.consume(identity);
      } catch (error) {
        if (!tooMany(error)) throw error;
        c.header('Retry-After', seconds(error.msBeforeNext));
        for (const [name, value] of Object.entries(minuteHeaders(WRITES_PER_MINUTE, error))) c.header(name, value);
        return errorBody(
          c,
          429,
          'rate_limited',
          `Too many submissions: at most ${WRITES_PER_MINUTE} a minute. Every submission is reviewed by hand, so there is no need to resend.`,
        );
      }
    }

    let minute: RateLimiterRes;
    try {
      minute = await perMinute[tier].consume(identity);
    } catch (error) {
      if (!tooMany(error)) throw error;
      c.header('Retry-After', seconds(error.msBeforeNext));
      for (const [name, value] of Object.entries(minuteHeaders(PER_MINUTE[tier], error))) c.header(name, value);
      return errorBody(c, 429, 'rate_limited', `Too many requests: at most ${PER_MINUTE[tier]} a minute. Try again shortly.`);
    }

    try {
      await perDay[tier].consume(identity);
    } catch (error) {
      if (!tooMany(error)) throw error;
      c.header('Retry-After', seconds(error.msBeforeNext));
      return errorBody(
        c,
        429,
        'rate_limited',
        `Daily limit reached: at most ${PER_DAY[tier]} requests a day. Download the full dataset, or try again tomorrow.`,
      );
    }

    await next();

    for (const [name, value] of Object.entries(minuteHeaders(PER_MINUTE[tier], minute))) c.res.headers.set(name, value);
  });
