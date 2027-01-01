import { API_URL } from '../config';

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];

export type Day = { day: string; requests: number };
export type Caller = { caller: 'key' | 'none' | 'website' | 'demo'; requests: number };
export type Endpoint = { route: string; requests: number; average_ms: number; failed: number };
export type Failure = { status: number; requests: number };
export type Account = {
  id: string;
  name: string;
  email: string;
  joined_at: string;
  keys: number;
  requests: number;
  rate_limited: number;
  last_call_at: string | null;
  daily: { used: number; resets_in_s: number | null };
};
export type Limits = { per_minute: number; per_day: number };
export type Visitor = {
  visitor: string;
  ip: string | null;
  country: string | null;
  network: string | null;
  requests: number;
  rate_limited: number;
  days: number;
  last_call_at: string;
};
export type Source = {
  user_id: string;
  account: string | null;
  source: string;
  country: string;
  requests: number;
  last_call_at: string;
};
export type EmptySearch = {
  categories: string;
  kind: string;
  district: string | null;
  region: string | null;
  searched_by: 'name' | 'address' | 'filters' | 'nearby' | 'town' | 'area';
  searches: number;
  last_at: string;
};
export type Review = { suggestions: number; reports: number; oldest_at: string | null };
export type Usage = {
  days: Range;
  requests: { today: number; week: number; month: number };
  counting_since: string | null;
  people: { accounts: number; new_accounts: number; keys: number; new_keys: number };
  daily: Day[];
  callers: Caller[];
  limits: Limits;
  accounts: Account[];
  endpoints: Endpoint[];
  failures: Failure[];
  sources: Source[];
  visitors: { total: number; today: number; top: Visitor[] };
  empty_searches: EmptySearch[];
  review: Review;
};

export async function fetchUsage(days: Range): Promise<Usage | null> {
  const response = await fetch(`${API_URL}/v1/admin/usage?days=${days}`, { credentials: 'include' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Usage request failed with ${response.status}`);
  return response.json();
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export const count = (value: number) => value.toLocaleString('en-GB');

export function shortDate(value: string): string {
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export function ago(value: string | null, now = Date.now()): string {
  if (!value) return 'Never';
  const elapsed = now - new Date(value).getTime();
  if (elapsed < MINUTE_MS) return 'Just now';
  if (elapsed < HOUR_MS) return `${Math.floor(elapsed / MINUTE_MS)} min ago`;
  if (elapsed < DAY_MS) return `${Math.floor(elapsed / HOUR_MS)} h ago`;
  return shortDate(value);
}

export function roundUp(value: number): number {
  const size = 10 ** Math.floor(Math.log10(Math.max(value, 4)));
  return [1, 2, 4, 6, 8, 10].map((step) => step * size).find((top) => top >= value) ?? 10 * size;
}

export function waitedFor(since: string | null, now = Date.now()): string {
  const days = since ? Math.floor((now - new Date(since).getTime()) / DAY_MS) : 0;
  if (days < 1) return 'less than a day';
  return days === 1 ? '1 day' : `${days} days`;
}

export function resetsIn(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  return minutes < 60 ? `Resets in ${minutes} min` : `Resets in ${Math.round(minutes / 60)} h`;
}
