import { createTally, laterOf } from './tally';

/** One finished request from someone without a key. */
export type VisitorEvent = { visitor: string; ip: string; status: number };

/** Everything one visitor sent in a day. */
export type VisitorTotal = { day: string; visitor: string; ip: string; requests: number; rateLimited: number; lastAt: Date };

const keyOf = ({ day, visitor }: VisitorTotal) => `${day}|${visitor}`;

function toTotal({ visitor, ip, status }: VisitorEvent, at: Date): VisitorTotal {
  return { day: at.toISOString().slice(0, 10), visitor, ip, requests: 1, rateLimited: status === 429 ? 1 : 0, lastAt: at };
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
  const { add, flush } = createTally({ keyOf, combine, save });
  return { record: (event: VisitorEvent, at = new Date()) => add(toTotal(event, at)), flush };
}
