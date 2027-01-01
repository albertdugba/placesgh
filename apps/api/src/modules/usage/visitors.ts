import { createTally, dayOf, laterOf } from './tally';

export type VisitorEvent = { visitor: string; ip: string; status: number };

export type VisitorTotal = {
  day: string;
  visitor: string;
  ip: string;
  requests: number;
  rateLimited: number;
  lastAt: Date;
};

const MAX_VISITORS_PER_DAY = 20_000;

const keyOf = ({ day, visitor }: VisitorTotal) => `${day}|${visitor}`;

function toTotal({ visitor, ip, status }: VisitorEvent, at: Date): VisitorTotal {
  return { day: dayOf(at), visitor, ip, requests: 1, rateLimited: status === 429 ? 1 : 0, lastAt: at };
}

function combine(a: VisitorTotal, b: VisitorTotal): VisitorTotal {
  return {
    ...a,
    requests: a.requests + b.requests,
    rateLimited: a.rateLimited + b.rateLimited,
    lastAt: laterOf(a.lastAt, b.lastAt),
  };
}

export function createVisitorCounter(save: (totals: VisitorTotal[]) => Promise<void>) {
  const { add, flush } = createTally({ keyOf, combine, save, maxPerDay: MAX_VISITORS_PER_DAY });
  return { record: (event: VisitorEvent, at = new Date()) => add(toTotal(event, at)), flush };
}
