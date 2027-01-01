import { createRequire } from 'node:module';
import { BlockList, isIP } from 'node:net';
import { type AsnResponse, type CountryResponse, open, type Reader } from 'maxmind';

export type Origin = { country: string | null; network: string | null };

type CountryRow = CountryResponse & { country_code?: string };
type Lists = { countries: Reader<CountryRow>; networks: Reader<AsnResponse> };

const require = createRequire(import.meta.url);
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
const NOWHERE: Origin = { country: null, network: null };

const PRIVATE_RANGES = [
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.168.0.0', 16],
  ['::1', 128],
  ['fc00::', 7],
  ['fe80::', 10],
] as const;

const family = (address: string) => (isIP(address) === 6 ? 'ipv6' : 'ipv4');

const privateAddresses = new BlockList();
for (const [start, bits] of PRIVATE_RANGES) privateAddresses.addSubnet(start, bits, family(start));

const isPublic = (address: string) => isIP(address) !== 0 && !privateAddresses.check(address, family(address));

let lists: Promise<Lists | null> | null = null;

async function openLists(): Promise<Lists> {
  const [countries, networks] = await Promise.all([
    open<CountryRow>(require.resolve('@ip-location-db/geo-whois-asn-country-mmdb/geo-whois-asn-country.mmdb')),
    open<AsnResponse>(require.resolve('@ip-location-db/dbip-asn-mmdb/dbip-asn.mmdb')),
  ]);

  return { countries, networks };
}

function reportMissingLists(error: unknown): null {
  console.error('Opening the IP location lists failed; locations will be unknown until a restart.', error);
  return null;
}

function readLists(): Promise<Lists | null> {
  lists ??= openLists().catch(reportMissingLists);
  return lists;
}

export async function locate(ip: string | null): Promise<Origin> {
  const address = ip?.split('/')[0] ?? '';
  if (!isPublic(address)) return NOWHERE;

  const opened = await readLists();
  if (!opened) return NOWHERE;

  const { countries, networks } = opened;
  const code = countries.get(address)?.country_code;

  return {
    country: code ? (countryNames.of(code) ?? code) : null,
    network: networks.get(address)?.autonomous_system_organization ?? null,
  };
}
