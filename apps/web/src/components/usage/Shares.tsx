import { type Caller, count, type Failure } from '../../lib/usage';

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
