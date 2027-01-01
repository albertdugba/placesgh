import { describe, expect, it } from 'vitest';
import { createTally } from './tally';

type Total = { id: string; count: number };

describe('createTally', () => {
  it('stops taking new entries past the daily limit, even after saving, but keeps counting known ones', async () => {
    const saved: Total[] = [];
    const tally = createTally<Total>({
      keyOf: ({ id }) => id,
      combine: (a, b) => ({ ...a, count: a.count + b.count }),
      save: async (totals) => void saved.push(...totals),
      maxPerDay: 2,
    });

    for (const id of ['a', 'b', 'c']) tally.add({ id, count: 1 });
    await tally.flush();
    for (const id of ['a', 'd']) tally.add({ id, count: 1 });
    await tally.flush();

    expect(saved.map(({ id }) => id)).toEqual(['a', 'b', 'a']);
  });

  it('keeps every total when a save fails at capacity, and saves them in a flush that was already waiting', async () => {
    const saved: Total[] = [];
    const started = Promise.withResolvers<void>();
    const firstSave = Promise.withResolvers<void>();
    const saves = [() => firstSave.promise, async (totals: Total[]) => void saved.push(...totals)];
    const tally = createTally<Total>({
      keyOf: ({ id }) => id,
      combine: (a, b) => ({ ...a, count: a.count + b.count }),
      save: (totals) => {
        started.resolve();
        return saves.shift()!(totals);
      },
    });

    for (let id = 0; id < 5_000; id++) tally.add({ id: `${id}`, count: 1 });
    const periodic = tally.flush();
    await started.promise;
    tally.add({ id: 'late', count: 1 });
    const final = tally.flush();
    firstSave.reject(new Error('database away'));

    await expect(periodic).rejects.toThrow('database away');
    await final;
    expect(saved.map(({ id }) => id)).toEqual(Array.from({ length: 5_000 }, (_, id) => `${id}`));
  });
});
