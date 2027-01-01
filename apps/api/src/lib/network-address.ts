import { isIPv4, isIPv6 } from 'node:net';

const IPV4_IN_IPV6 = /^::ffff:(?=\d+\.)/i;
const IPV6_GROUPS = 8;
const NETWORK_GROUPS = 4;

const groupsOf = (part = '') => part.split(':').filter(Boolean);

function ipv6Network(address: string): string {
  const [start, end] = address.split('::').map(groupsOf);
  const missing = IPV6_GROUPS - start!.length - (end?.length ?? 0);
  const groups = [...start!, ...Array(Math.max(missing, 0)).fill('0'), ...(end ?? [])];
  const network = groups.slice(0, NETWORK_GROUPS).map((group) => Number.parseInt(group, 16).toString(16));

  return `${network.join(':')}::/64`;
}

export function networkAddress(ip: string): string {
  const address = ip.replace(IPV4_IN_IPV6, '');
  if (isIPv4(address)) return address;
  return isIPv6(address) ? ipv6Network(address) : 'unknown';
}
