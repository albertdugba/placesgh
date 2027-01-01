import { createTally, dayOf, laterOf } from './tally';

export type SearchedBy = 'name' | 'address' | 'filters' | 'nearby' | 'town' | 'area';

export type EmptySearch = { categories: string; regionId: string; districtId: string; searchedBy: SearchedBy };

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
type Filters = {
  category?: string;
  categories?: readonly string[];
  regionId?: string;
  districtId?: string;
  attributeIn?: Record<string, readonly string[]>;
  denominations?: readonly string[];
  brand?: string;
  service?: string;
  hasImage?: boolean;
  minConfidence?: number;
};

const MAX_SEARCHES_PER_DAY = 20_000;

const isNarrowed = ({ attributeIn, denominations, brand, service, hasImage, minConfidence }: Filters) =>
  Object.keys(attributeIn ?? {}).length > 0 ||
  Boolean(denominations?.length || brand || service || hasImage) ||
  minConfidence !== undefined;

function searchedBy(query: Query, filters: Filters): SearchedBy {
  if (query.q) return 'name';
  if (query.digital_address || query.postcode) return 'address';
  if (isNarrowed(filters)) return 'filters';
  if (query.near) return 'nearby';
  if (query.locality || query.neighbourhood) return 'town';
  return 'area';
}

function categoriesOf({ category, categories }: Filters): string {
  if (category) return category;
  return [...new Set(categories)].sort().join(',');
}

const isLaterPage = ({ cursor, q, near }: Query) => Boolean(cursor) && !q && !near;

export function emptySearchOf(query: Query, filters: Filters): EmptySearch | null {
  if (isLaterPage(query) || query.updated_since) return null;

  return {
    categories: categoriesOf(filters),
    regionId: filters.regionId ?? '',
    districtId: filters.districtId ?? '',
    searchedBy: searchedBy(query, filters),
  };
}

const keyOf = (total: EmptySearchTotal) => [total.day, total.categories, total.regionId, total.districtId, total.searchedBy].join('|');

function toTotal(search: EmptySearch, at: Date): EmptySearchTotal {
  return { ...search, day: dayOf(at), searches: 1, lastAt: at };
}

function combine(a: EmptySearchTotal, b: EmptySearchTotal): EmptySearchTotal {
  return { ...a, searches: a.searches + b.searches, lastAt: laterOf(a.lastAt, b.lastAt) };
}

export function createEmptySearchCounter(save: (totals: EmptySearchTotal[]) => Promise<void>) {
  const { add, flush } = createTally({ keyOf, combine, save, maxPerDay: MAX_SEARCHES_PER_DAY });
  return { record: (search: EmptySearch, at = new Date()) => add(toTotal(search, at)), flush };
}
