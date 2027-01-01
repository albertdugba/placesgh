import { describe, expect, it } from 'vitest';
import { createVisitorCounter, type VisitorTotal } from './visitors';

describe('createVisitorCounter', () => {
  it('counts each visitor per day, with the calls that went over the limit', async () => {
    const saved: VisitorTotal[] = [];
    const counter = createVisitorCounter(async (totals) => void saved.push(...totals));

    counter.record({ visitor: 'a', ip: '192.0.2.1', status: 200 }, new Date('2027-01-01T23:59:00Z'));
    counter.record({ visitor: 'a', ip: '192.0.2.1', status: 429 }, new Date('2027-01-01T23:59:30Z'));
    counter.record({ visitor: 'a', ip: '192.0.2.1', status: 200 }, new Date('2027-01-02T00:00:00Z'));
    counter.record({ visitor: 'b', ip: '192.0.2.2', status: 200 }, new Date('2027-01-02T00:00:00Z'));
    await counter.flush();

    expect(saved.map(({ lastAt, ...total }) => total)).toEqual([
      { day: '2027-01-01', visitor: 'a', ip: '192.0.2.1', requests: 2, rateLimited: 1 },
      { day: '2027-01-02', visitor: 'a', ip: '192.0.2.1', requests: 1, rateLimited: 0 },
      { day: '2027-01-02', visitor: 'b', ip: '192.0.2.2', requests: 1, rateLimited: 0 },
    ]);
  });
});
