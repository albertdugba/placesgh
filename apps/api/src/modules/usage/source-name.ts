const TOOLS: [RegExp, string][] = [
  [/^curl\//i, 'curl'],
  [/^wget\//i, 'Wget'],
  [/postman/i, 'Postman'],
  [/insomnia/i, 'Insomnia'],
  [/^bruno/i, 'Bruno'],
  [/^httpie\//i, 'HTTPie'],
  [/python|aiohttp|httpx/i, 'Python'],
  [/^(node|undici|axios|got|node-fetch)\b/i, 'Node.js'],
  [/^bun\//i, 'Bun'],
  [/^deno\//i, 'Deno'],
  [/^dart\//i, 'Flutter or Dart'],
  [/okhttp/i, 'Android or Java'],
  [/cfnetwork/i, 'iPhone or Mac app'],
  [/^go-http-client/i, 'Go'],
  [/^(java|apache-httpclient)\b/i, 'Java'],
  [/guzzle|^php/i, 'PHP'],
  [/^(ruby|faraday)\b/i, 'Ruby'],
  [/bot\b|crawler|spider/i, 'Bot'],
  [/^mozilla\//i, 'Web browser'],
];
const MAX_HOST_LENGTH = 253;

type CallerHeaders = { origin?: string; referer?: string; userAgent?: string };

function siteOf(address: string | undefined): string | null {
  if (!address || !URL.canParse(address)) return null;
  const { protocol, hostname } = new URL(address);
  const isSite = protocol === 'https:' || protocol === 'http:';

  return isSite && hostname.length <= MAX_HOST_LENGTH ? hostname : null;
}

const toolOf = (userAgent = '') => TOOLS.find(([pattern]) => pattern.test(userAgent))?.[1] ?? 'Other app';

export function sourceName({ origin, referer, userAgent }: CallerHeaders): string {
  return siteOf(origin) ?? siteOf(referer) ?? toolOf(userAgent);
}
