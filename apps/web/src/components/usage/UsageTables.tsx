import {
  type Account,
  ago,
  type Caller,
  count,
  type EmptySearch,
  type Endpoint,
  type Failure,
  type Limits,
  resetsIn,
  shortDate,
  type Visitor,
} from '../../lib/usage';

const CALLER_NAMES: Record<Caller['caller'], string> = {
  key: 'People with a key',
  none: 'People without a key',
  website: 'The PlacesGH website',
  demo: 'The API docs',
};

const FAILURE_NAMES: Record<number, string> = {
  400: 'Something wrong in the request',
  401: 'Key missing or not valid',
  404: 'Not found',
  429: 'Went over the limit',
  500: 'Our mistake',
  503: 'API too busy',
};

const failureName = (status: number) => FAILURE_NAMES[status] ?? (status >= 500 ? 'Server problem' : 'Request refused');

type Share = { id: string; name: string; note?: string; requests: number };

function Shares({ rows, empty }: { rows: Share[]; empty: string }) {
  if (rows.length === 0) return <p className="usage-none">{empty}</p>;
  const most = Math.max(...rows.map((row) => row.requests));

  return (
    <ul className="usage-shares">
      {rows.map((row) => (
        <li key={row.id}>
          <span>
            {row.name}
            {row.note ? <small>{row.note}</small> : null}
          </span>
          <b>{count(row.requests)}</b>
          <i style={{ width: `${(row.requests / most) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
}

export function Callers({ callers }: { callers: Caller[] }) {
  const rows = callers.map(({ caller, requests }) => ({ id: caller, name: CALLER_NAMES[caller], requests }));
  return <Shares rows={rows} empty="No requests yet." />;
}

export function Failures({ failures }: { failures: Failure[] }) {
  const rows = failures.map(({ status, requests }) => ({
    id: String(status),
    name: failureName(status),
    note: String(status),
    requests,
  }));
  return <Shares rows={rows} empty="Nothing failed." />;
}

function DailyUse({ daily, limit }: { daily: Account['daily']; limit: number }) {
  return (
    <>
      {count(daily.used)} of {count(limit)}
      <span className="usage-meter">
        <i style={{ width: `${(daily.used / limit) * 100}%` }} data-high={daily.used >= limit * 0.8 || undefined} />
      </span>
      {daily.resets_in_s === null ? null : <small>{resetsIn(daily.resets_in_s)}</small>}
    </>
  );
}

export function Accounts({ accounts, limits }: { accounts: Account[]; limits: Limits }) {
  if (accounts.length === 0) return <p className="usage-none">No accounts yet.</p>;

  return (
    <div className="usage-scroll">
      <table>
        <thead>
          <tr>
            <th>Account</th>
            <th>Daily limit used</th>
            <th className="num">Requests</th>
            <th className="num">Over the limit</th>
            <th className="num">Keys</th>
            <th>Last call</th>
            <th>Joined</th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((account) => (
            <tr key={account.id}>
              <td>
                <strong>{account.name}</strong>
                <small>{account.email}</small>
              </td>
              <td>
                <DailyUse daily={account.daily} limit={limits.per_day} />
              </td>
              <td className="num">{count(account.requests)}</td>
              <td className="num">{count(account.rate_limited)}</td>
              <td className="num">{account.keys}</td>
              <td>{ago(account.last_call_at)}</td>
              <td>{shortDate(account.joined_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Visitors({ visitors }: { visitors: Visitor[] }) {
  if (visitors.length === 0) return <p className="usage-none">Nobody has called without a key yet.</p>;

  return (
    <div className="usage-scroll">
      <table>
        <thead>
          <tr>
            <th>IP address</th>
            <th>Where from</th>
            <th className="num">Requests</th>
            <th className="num">Over the limit</th>
            <th className="num">Days active</th>
            <th>Last call</th>
          </tr>
        </thead>
        <tbody>
          {visitors.map((visitor) => (
            <tr key={visitor.visitor}>
              <td>
                <code>{visitor.ip ?? visitor.visitor}</code>
              </td>
              <td>
                {visitor.country ?? 'Unknown'}
                {visitor.network ? <small className="usage-network">{visitor.network}</small> : null}
              </td>
              <td className="num">{count(visitor.requests)}</td>
              <td className="num">{count(visitor.rate_limited)}</td>
              <td className="num">{visitor.days}</td>
              <td>{ago(visitor.last_call_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const SEARCHED_BY: Record<EmptySearch['searched_by'], string> = {
  name: 'By name',
  address: 'By digital address or postcode',
  nearby: 'Near a location',
  town: 'In a town or neighbourhood',
  area: 'By listing',
};

const areaOf = ({ district, region }: EmptySearch) => [district, region].filter(Boolean).join(', ') || 'No area given';

export function EmptySearches({ searches }: { searches: EmptySearch[] }) {
  if (searches.length === 0) return <p className="usage-none">Every search found something.</p>;

  return (
    <div className="usage-scroll">
      <table>
        <thead>
          <tr>
            <th>Looking for</th>
            <th>Where</th>
            <th>How they searched</th>
            <th className="num">Searches</th>
            <th>Last time</th>
          </tr>
        </thead>
        <tbody>
          {searches.map((search) => (
            <tr key={[search.kind, search.district, search.region, search.searched_by].join('|')}>
              <td>
                <strong>{search.kind}</strong>
              </td>
              <td>{areaOf(search)}</td>
              <td>{SEARCHED_BY[search.searched_by]}</td>
              <td className="num">{count(search.searches)}</td>
              <td>{ago(search.last_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Endpoints({ endpoints }: { endpoints: Endpoint[] }) {
  if (endpoints.length === 0) return <p className="usage-none">No requests yet.</p>;

  return (
    <div className="usage-scroll">
      <table>
        <thead>
          <tr>
            <th>Endpoint</th>
            <th className="num">Requests</th>
            <th className="num">Average time</th>
            <th className="num">Failed</th>
          </tr>
        </thead>
        <tbody>
          {endpoints.map((endpoint) => (
            <tr key={endpoint.route}>
              <td>{endpoint.route === 'unknown' ? 'Addresses that don’t exist' : <code>{endpoint.route}</code>}</td>
              <td className="num">{count(endpoint.requests)}</td>
              <td className="num">{count(endpoint.average_ms)} ms</td>
              <td className="num">{count(endpoint.failed)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
