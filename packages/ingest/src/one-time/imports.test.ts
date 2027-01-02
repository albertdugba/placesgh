import { describe, expect, it } from 'vitest';
import { tasks } from '../tasks';
import { ONE_TIME_IMPORTS } from './imports';

describe('one-time imports', () => {
  it('names a known task and a unique id for every import', () => {
    expect(ONE_TIME_IMPORTS.filter(({ task }) => !tasks[task])).toEqual([]);
    expect(new Set(ONE_TIME_IMPORTS.map(({ id }) => id)).size).toBe(ONE_TIME_IMPORTS.length);
  });

  it('adds reviewed places before community services, which would otherwise claim them without their address cells', () => {
    const order = ONE_TIME_IMPORTS.map(({ task }) => task);

    expect(order.indexOf('reviewed-places-2027-01')).toBeGreaterThanOrEqual(0);
    expect(order.indexOf('reviewed-places-2027-01')).toBeLessThan(order.indexOf('community-services-2027-01'));
  });
});
