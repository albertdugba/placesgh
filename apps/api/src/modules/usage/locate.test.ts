import { describe, expect, it } from 'vitest';
import { locate } from './locate';

describe('locate', () => {
  it('finds the country and network, also for an IPv6 network', async () => {
    expect((await locate('102.176.1.1')).country).toBe('Ghana');
    expect(await locate('2001:4860:4860:0::/64')).toEqual({ country: 'United States', network: 'Google LLC' });
  });

  it('answers nothing for private, missing and unreadable addresses', async () => {
    const nowhere = { country: null, network: null };

    expect(await locate('192.168.1.5')).toEqual(nowhere);
    expect(await locate(null)).toEqual(nowhere);
    expect(await locate('unknown')).toEqual(nowhere);
  });
});
