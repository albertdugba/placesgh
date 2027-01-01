import { isIPv4, isIPv6 } from 'node:net';

const IPV4_IN_IPV6 = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/;
const IPV6_GROUPS = 8;
const NETWORK_GROUPS = 4;

const shortestForm = (ipv6: string) => new URL(`http://[${ipv6.split('%')[0]}]`).hostname.slice(1, -1);

const groupsOf = (part = '') => part.split(':').filter(Boolean);

function embeddedIpv4(ipv6: string): string | null {
  const match = IPV4_IN_IPV6.exec(ipv6);
  if (!match) return null;
  const [high, low] = [Number.parseInt(match[1]!, 16), Number.parseInt(match[2]!, 16)];

  return [high >> 8, high & 255, low >> 8, low & 255].join('.');
}

function ipv6Network(ipv6: string): string {
  const [start, end] = ipv6.split('::').map(groupsOf);
  const missing = IPV6_GROUPS - start!.length - (end?.length ?? 0);
  const groups = [...start!, ...Array(missing).fill('0'), ...(end ?? [])];

  return `${groups.slice(0, NETWORK_GROUPS).join(':')}::/64`;
}

export function networkAddress(ip: string): string {
  if (isIPv4(ip)) return ip;
  if (!isIPv6(ip)) return 'unknown';
  const address = shortestForm(ip);

  return embeddedIpv4(address) ?? ipv6Network(address);
}
