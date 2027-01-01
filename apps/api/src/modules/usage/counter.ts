import { createTally, laterOf } from './tally';

/** One finished request. */
export type UsageEvent = { keyId: string; userId: string; route: string; status: number; ms: number };

/** Every request in one hour that shares a key, endpoint and status. */
export type UsageTotal = Omit<UsageEvent, 'ms'> & { hour: Date; requests: number; totalMs: number; lastAt: Date };

const HOUR_MS = 3_600_000;

const startOfHour = (at: Date) => new Date(Math.floor(at.getTime() / HOUR_MS) * HOUR_MS);

const keyOf = ({ hour, keyId, userId, route, status }: UsageTotal) => [hour.getTime(), keyId, userId, route, status].join('|');

function toTotal({ ms, ...event }: UsageEvent, at: Date): UsageTotal {
  return { ...event, hour: startOfHour(at), requests: 1, totalMs: Math.round(ms), lastAt: at };
}

function combine(a: UsageTotal, b: UsageTotal): UsageTotal {
  return { ...a, requests: a.requests + b.requests, totalMs: a.totalMs + b.totalMs, lastAt: laterOf(a.lastAt, b.lastAt) };
}

export function createUsageCounter(save: (totals: UsageTotal[]) => Promise<void>) {
  const { add, flush } = createTally({ keyOf, combine, save });
  return { record: (event: UsageEvent, at = new Date()) => add(toTotal(event, at)), flush };
}
