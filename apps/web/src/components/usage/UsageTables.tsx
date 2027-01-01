import {
  type Account,
  ago,
  count,
  type EmptySearch,
  type Endpoint,
  type Limits,
  resetsIn,
  type Source,
  shortDate,
  type Visitor,
} from '../../lib/usage';
import DataTable, { type Column } from './DataTable';

const NEARLY_FULL = 0.8;

function DailyUse({ daily, limit }: { daily: Account['daily']; limit: number }) {
  return (
    <>
      {count(daily.used)} of {count(limit)}
      <span className="usage-meter">
        <i style={{ width: `${(daily.used / limit) * 100}%` }} data-high={daily.used >= limit * NEARLY_FULL || undefined} />
      </span>
      {daily.resets_in_s === null ? null : <small>{resetsIn(daily.resets_in_s)}</small>}
    </>
  );
}

const accountColumns = (limits: Limits): Column<Account>[] => [
  {
    title: 'Account',
    cell: (account) => (
      <>
        <strong>{account.name}</strong>
        <small>{account.email}</small>
      </>
    ),
  },
  { title: 'Daily limit used', cell: (account) => <DailyUse daily={account.daily} limit={limits.per_day} /> },
  { title: 'Requests', isNumber: true, cell: (account) => count(account.requests) },
  { title: 'Over the limit', isNumber: true, cell: (account) => count(account.rate_limited) },
  { title: 'Keys', isNumber: true, cell: (account) => account.keys },
  { title: 'Last call', cell: (account) => ago(account.last_call_at) },
  { title: 'Joined', cell: (account) => shortDate(account.joined_at) },
];

export function Accounts({ accounts, limits }: { accounts: Account[]; limits: Limits }) {
  return <DataTable columns={accountColumns(limits)} rows={accounts} keyOf={(account) => account.id} empty="No accounts yet." />;
}

const VISITOR_COLUMNS: Column<Visitor>[] = [
  { title: 'IP address', cell: (visitor) => <code>{visitor.ip ?? visitor.visitor}</code> },
  {
    title: 'Where from',
    cell: (visitor) => (
      <>
        {visitor.country ?? 'Unknown'}
        {visitor.network ? <small className="usage-network">{visitor.network}</small> : null}
      </>
    ),
  },
  { title: 'Requests', isNumber: true, cell: (visitor) => count(visitor.requests) },
  { title: 'Over the limit', isNumber: true, cell: (visitor) => count(visitor.rate_limited) },
  { title: 'Days active', isNumber: true, cell: (visitor) => visitor.days },
  { title: 'Last call', cell: (visitor) => ago(visitor.last_call_at) },
];

export function Visitors({ visitors }: { visitors: Visitor[] }) {
  return (
    <DataTable
      columns={VISITOR_COLUMNS}
      rows={visitors}
      keyOf={(visitor) => visitor.visitor}
      empty="Nobody has called without a key yet."
    />
  );
}

const ownerOf = ({ account, user_id }: Source) => account ?? (user_id === 'none' ? 'No key' : 'Deleted account');
const sourceKey = (source: Source) => [source.user_id, source.source, source.country].join('|');

const SOURCE_COLUMNS: Column<Source>[] = [
  { title: 'Website or app', cell: (source) => <strong>{source.source}</strong> },
  { title: 'Who', cell: ownerOf },
  { title: 'Country', cell: (source) => source.country || 'Unknown' },
  { title: 'Requests', isNumber: true, cell: (source) => count(source.requests) },
  { title: 'Last call', cell: (source) => ago(source.last_call_at) },
];

export function Sources({ sources }: { sources: Source[] }) {
  return <DataTable columns={SOURCE_COLUMNS} rows={sources} keyOf={sourceKey} empty="No calls from other websites or apps yet." />;
}

const SEARCHED_BY: Record<EmptySearch['searched_by'], string> = {
  name: 'By name',
  address: 'By digital address or postcode',
  filters: 'With extra filters',
  nearby: 'Near a location',
  town: 'In a town or neighbourhood',
  area: 'By listing',
};

const areaOf = ({ district, region }: EmptySearch) => [district, region].filter(Boolean).join(', ') || 'No area given';
const searchKey = (search: EmptySearch) => [search.categories, search.district, search.region, search.searched_by].join('|');

const EMPTY_SEARCH_COLUMNS: Column<EmptySearch>[] = [
  { title: 'Looking for', cell: (search) => <strong>{search.kind}</strong> },
  { title: 'Where', cell: areaOf },
  { title: 'How they searched', cell: (search) => SEARCHED_BY[search.searched_by] },
  { title: 'Searches', isNumber: true, cell: (search) => count(search.searches) },
  { title: 'Last time', cell: (search) => ago(search.last_at) },
];

export function EmptySearches({ searches }: { searches: EmptySearch[] }) {
  return <DataTable columns={EMPTY_SEARCH_COLUMNS} rows={searches} keyOf={searchKey} empty="Every search found something." />;
}

const ENDPOINT_COLUMNS: Column<Endpoint>[] = [
  {
    title: 'Endpoint',
    cell: ({ route }) => (route === 'unknown' ? "Addresses that don't exist" : <code>{route}</code>),
  },
  { title: 'Requests', isNumber: true, cell: (endpoint) => count(endpoint.requests) },
  { title: 'Average time', isNumber: true, cell: (endpoint) => `${count(endpoint.average_ms)} ms` },
  { title: 'Failed', isNumber: true, cell: (endpoint) => count(endpoint.failed) },
];

export function Endpoints({ endpoints }: { endpoints: Endpoint[] }) {
  return <DataTable columns={ENDPOINT_COLUMNS} rows={endpoints} keyOf={(endpoint) => endpoint.route} empty="No requests yet." />;
}
