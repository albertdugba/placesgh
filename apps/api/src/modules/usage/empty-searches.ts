import { createTally, laterOf } from './tally';

export type SearchedBy = 'name' | 'address' | 'nearby' | 'town' | 'area';

/** One search that found nothing. Empty strings stand for "not asked for". */
export type EmptySearch = { categories: string; regionId: string; districtId: string; searchedBy: SearchedBy };

/** The same empty search, added up over a day. */
export type EmptySearchTotal = EmptySearch & { day: string; searches: number; lastAt: Date };

type Query = {
  q?: string;
  near?: string;
  digital_address?: string;
  postcode?: string;
  locality?: string;
  neighbourhood?: string;
  updated_since?: string;
  cursor?: string;
};
type Filters = { category?: string; categories?: readonly string[]; regionId?: string; districtId?: string };

function searchedBy(query: Query): SearchedBy {
  if (query.q) return 'name';
  if (query.digital_address || query.postcode) return 'address';
  if (query.near) return 'nearby';
  if (query.locality || query.neighbourhood) return 'town';
  return 'area';
}

function categoriesOf({ category, categories }: Filters): string {
  if (category) return category;
  return [...new Set(categories)].sort().join(',');
}

/** Null when nothing missing explains the empty page: the end of a list, or a check for recent changes. */
export function emptySearchOf(query: Query, filters: Filters): EmptySearch | null {
  if (query.cursor || query.updated_since) return null;

  return {
    categories: categoriesOf(filters),
    regionId: filters.regionId ?? '',
    districtId: filters.districtId ?? '',
    searchedBy: searchedBy(query),
  };
}

const keyOf = (total: EmptySearchTotal) => [total.day, total.categories, total.regionId, total.districtId, total.searchedBy].join('|');

function toTotal(search: EmptySearch, at: Date): EmptySearchTotal {
  return { ...search, day: at.toISOString().slice(0, 10), searches: 1, lastAt: at };
}

function combine(a: EmptySearchTotal, b: EmptySearchTotal): EmptySearchTotal {
  return { ...a, searches: a.searches + b.searches, lastAt: laterOf(a.lastAt, b.lastAt) };
}

export function createEmptySearchCounter(save: (totals: EmptySearchTotal[]) => Promise<void>) {
  const { add, flush } = createTally({ keyOf, combine, save });
  return { record: (search: EmptySearch, at = new Date()) => add(toTotal(search, at)), flush };
}
