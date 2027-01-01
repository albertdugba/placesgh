import { describe, expect, it } from 'vitest';
import { networkAddress } from './network-address';

describe('networkAddress', () => {
  it('treats one IPv6 network as one caller, so changing address does not look like a new one', () => {
    const expected = '2001:db8:0:1::/64';

    expect(networkAddress('2001:db8:0:1::5')).toBe(expected);
    expect(networkAddress('2001:0DB8:0000:0001:aaaa:bbbb:cccc:dddd')).toBe(expected);
    expect(networkAddress('2001:db8::5')).toBe('2001:db8:0:0::/64');
  });

  it('keeps IPv4 as it is and refuses anything that is not an address', () => {
    expect(networkAddress('::ffff:192.0.2.1')).toBe('192.0.2.1');
    expect(networkAddress('::ffff:c000:201')).toBe('192.0.2.1');
    expect(networkAddress('0:0:0:0:0:FFFF:c000:0201')).toBe('192.0.2.1');
    expect(networkAddress('fe80::1%eth0')).toBe('fe80:0:0:0::/64');
    expect(networkAddress('192.0.2.1')).toBe('192.0.2.1');
    expect(networkAddress('<script>')).toBe('unknown');
  });
});
