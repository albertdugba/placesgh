import { createTally, dayOf, laterOf } from './tally';

export type SourceEvent = { userId: string; source: string; country: string };

export type SourceTotal = SourceEvent & { day: string; requests: number; lastAt: Date };

const MAX_SOURCES_PER_DAY = 20_000;

const keyOf = ({ day, userId, source, country }: SourceTotal) => [day, userId, source, country].join('|');

const toTotal = (event: SourceEvent, at: Date): SourceTotal => ({ ...event, day: dayOf(at), requests: 1, lastAt: at });

function combine(a: SourceTotal, b: SourceTotal): SourceTotal {
  return { ...a, requests: a.requests + b.requests, lastAt: laterOf(a.lastAt, b.lastAt) };
}

export function createSourceCounter(save: (totals: SourceTotal[]) => Promise<void>) {
  const { add, flush } = createTally({ keyOf, combine, save, maxPerDay: MAX_SOURCES_PER_DAY });
  return { record: (event: SourceEvent, at = new Date()) => add(toTotal(event, at)), flush };
}
