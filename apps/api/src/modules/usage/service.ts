import { getCategory } from '@placesgh/categories';
import { dailyUse, FREE_LIMITS } from '../../middleware/rate-limit';
import { locate } from './locate';
import * as repo from './repository';

const DAY_MS = 86_400_000;

export function startOfRange(days: number, now = new Date()): string {
  const today = Math.floor(now.getTime() / DAY_MS) * DAY_MS;
  return new Date(today - (days - 1) * DAY_MS).toISOString();
}

const NAMES_SHOWN = 2;

export function describeCategories(ids: string): string {
  if (!ids) return 'Any kind of place';
  const names = ids.split(',').map((id) => getCategory(id)?.name ?? id);
  const more = names.length - NAMES_SHOWN;
  return names.slice(0, NAMES_SHOWN).join(', ') + (more > 0 ? ` and ${more} more` : '');
}

type AccountRow = Awaited<ReturnType<typeof repo.accounts>>[number];
type VisitorRow = Awaited<ReturnType<typeof repo.topVisitors>>[number];
type EmptySearchRow = Awaited<ReturnType<typeof repo.emptySearches>>[number];

const withDailyUse = async (account: AccountRow) => ({ ...account, daily: await dailyUse(account.id) });
const withOrigin = async (visitor: VisitorRow) => ({ ...visitor, ...(await locate(visitor.ip)) });
const withKind = (search: EmptySearchRow) => ({ ...search, kind: describeCategories(search.categories) });

async function traffic(since: string) {
  const [summary, daily, callers, endpoints, failures] = await Promise.all([
    repo.summary(),
    repo.daily(since),
    repo.callers(since),
    repo.endpoints(since),
    repo.failures(since),
  ]);
  const { counting_since, ...requests } = summary;

  return {
    requests,
    counting_since: counting_since ? new Date(counting_since).toISOString() : null,
    daily: [...daily],
    callers: [...callers],
    endpoints: [...endpoints],
    failures: [...failures],
  };
}

async function audience(since: string) {
  const [people, accounts, visitors, topVisitors, sources] = await Promise.all([
    repo.people(since),
    repo.accounts(since),
    repo.countVisitors(since),
    repo.topVisitors(since),
    repo.sources(since),
  ]);

  return {
    people,
    limits: FREE_LIMITS,
    accounts: await Promise.all(accounts.map(withDailyUse)),
    sources: [...sources],
    visitors: { ...visitors, top: await Promise.all(topVisitors.map(withOrigin)) },
  };
}

async function gaps(since: string) {
  const [emptySearches, review] = await Promise.all([repo.emptySearches(since), repo.reviewQueue()]);

  return { empty_searches: emptySearches.map(withKind), review };
}

export async function usage(days: number) {
  const since = startOfRange(days);

  return { days, ...(await traffic(since)), ...(await audience(since)), ...(await gaps(since)) };
}
