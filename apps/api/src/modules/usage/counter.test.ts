import { describe, expect, it } from 'vitest';
import { createUsageCounter, type UsageTotal } from './counter';

const call = { keyId: 'key-1', userId: 'ama', route: '/v1/places', status: 200, ms: 40 };

describe('createUsageCounter', () => {
  it('adds up requests in the same hour and keeps other hours apart', async () => {
    const saved: UsageTotal[] = [];
    const counter = createUsageCounter(async (totals) => void saved.push(...totals));

    counter.record(call, new Date('2027-01-01T10:05:00Z'));
    counter.record({ ...call, ms: 60 }, new Date('2027-01-01T10:55:00Z'));
    counter.record(call, new Date('2027-01-01T11:00:00Z'));
    await counter.flush();

    expect(saved.map(({ requests, totalMs }) => ({ requests, totalMs }))).toEqual([
      { requests: 2, totalMs: 100 },
      { requests: 1, totalMs: 40 },
    ]);
  });

  it('keeps counts when saving fails, including calls made meanwhile', async () => {
    const saved: UsageTotal[] = [];
    let isDown = true;
    const counter = createUsageCounter(async (totals) => {
      counter.record(call);
      if (isDown) throw new Error('database down');
      saved.push(...totals);
    });

    counter.record(call);
    await expect(counter.flush()).rejects.toThrow('database down');
    isDown = false;
    await counter.flush();

    expect(saved.reduce((sum, { requests }) => sum + requests, 0)).toBe(2);
  });
});
