import { getCategory } from '@placesgh/categories';
import { dailyUse, FREE_LIMITS } from '../../middleware/rate-limit';
import { locate } from './locate';
import * as repo from './repository';

const DAY_MS = 86_400_000;

/** Midnight in Ghana, which is UTC all year, at the start of the first of `days` days ending today. */
export function startOfRange(days: number, now = new Date()): string {
  const today = Math.floor(now.getTime() / DAY_MS) * DAY_MS;
  return new Date(today - (days - 1) * DAY_MS).toISOString();
}

const NAMES_SHOWN = 2;

/** "Pharmacy, Chemical seller" for a stored list of category ids. */
export function describeCategories(ids: string): string {
  if (!ids) return 'Any kind of place';
  const names = ids.split(',').map((id) => getCategory(id)?.name ?? id);
  const more = names.length - NAMES_SHOWN;
  return names.slice(0, NAMES_SHOWN).join(', ') + (more > 0 ? ` and ${more} more` : '');
}

type AccountRow = Awaited<ReturnType<typeof repo.accounts>>[number];

const withDailyUse = async (account: AccountRow) => ({ ...account, daily: await dailyUse(account.id) });

type VisitorRow = Awaited<ReturnType<typeof repo.topVisitors>>[number];

const withOrigin = async (visitor: VisitorRow) => ({ ...visitor, ...(await locate(visitor.ip)) });

export async function usage(days: number) {
  const since = startOfRange(days);
  const [summary, people, daily, callers, accounts, endpoints, failures, visitors, topVisitors, emptySearches, review] =
    await Promise.all([
      repo.summary(),
      repo.people(since),
      repo.daily(since),
      repo.callers(since),
      repo.accounts(since),
      repo.endpoints(since),
      repo.failures(since),
      repo.countVisitors(since),
      repo.topVisitors(since),
      repo.emptySearches(since),
      repo.reviewQueue(),
    ]);

  return {
    days,
    requests: { today: summary.today, week: summary.week, month: summary.month },
    counting_since: summary.counting_since ? new Date(summary.counting_since).toISOString() : null,
    people,
    daily: [...daily],
    callers: [...callers],
    limits: FREE_LIMITS,
    accounts: await Promise.all(accounts.map(withDailyUse)),
    endpoints: [...endpoints],
    failures: [...failures],
    visitors: { ...visitors, top: await Promise.all(topVisitors.map(withOrigin)) },
    empty_searches: emptySearches.map(({ categories, ...search }) => ({ ...search, kind: describeCategories(categories) })),
    review,
  };
}
