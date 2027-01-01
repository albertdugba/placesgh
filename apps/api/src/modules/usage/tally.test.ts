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
});
