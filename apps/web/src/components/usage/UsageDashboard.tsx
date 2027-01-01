import { useCallback, useEffect, useState } from 'react';
import { authClient } from '../../lib/auth-client';
import { signInWithGitHub } from '../../lib/sign-in';
import { count, fetchUsage, RANGES, type Range, shortDate, type Usage } from '../../lib/usage';
import DailyChart from './DailyChart';
import ReviewQueue from './ReviewQueue';
import { Accounts, Callers, EmptySearches, Endpoints, Failures, Visitors } from './UsageTables';
import '../keys.css';
import './usage.css';

type View = 'loading' | 'signed-out' | 'not-owner' | 'failed' | 'ready';

async function load(range: Range): Promise<{ view: View; usage: Usage | null }> {
  const { data, error } = await authClient.getSession();
  if (error) return { view: 'failed', usage: null };
  if (!data?.session) return { view: 'signed-out', usage: null };
  const usage = await fetchUsage(range);
  return { view: usage ? 'ready' : 'not-owner', usage };
}

function Figure({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{count(value)}</dd>
      {note ? <small>{note}</small> : null}
    </div>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="keys-state">
      <h1 className="keys-state-title">{title}</h1>
      {children}
    </div>
  );
}

export default function UsageDashboard() {
  const [range, setRange] = useState<Range>(30);
  const [view, setView] = useState<View>('loading');
  const [usage, setUsage] = useState<Usage | null>(null);

  const refresh = useCallback(async () => {
    const result = await load(range).catch(() => ({ view: 'failed' as const, usage: null }));
    setView(result.view);
    setUsage(result.usage);
  }, [range]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (view === 'loading') return <div className="keys-state">Loading…</div>;

  if (view === 'signed-out') {
    return (
      <Message title="Sign in to see usage">
        <button
          className="btn primary"
          type="button"
          onClick={() => signInWithGitHub(window.location.href).catch(() => setView('failed'))}
        >
          Continue with GitHub
        </button>
      </Message>
    );
  }

  if (view === 'not-owner') {
    return (
      <Message title="This page is private">
        <p className="keys-state-sub">The account you're signed in with can't open it.</p>
      </Message>
    );
  }

  if (view === 'failed' || !usage) {
    return (
      <Message title="We couldn't load usage">
        <button className="btn primary" type="button" onClick={refresh}>
          Try again
        </button>
      </Message>
    );
  }

  const { requests, people } = usage;

  return (
    <div className="usage">
      <header className="usage-head">
        <h1 className="keys-title">Usage</h1>
        <p className="keys-sub">
          {usage.counting_since ? `Counting since ${shortDate(usage.counting_since)}. ` : 'No requests counted yet. '}
          New requests show up within a minute.
        </p>
      </header>

      <dl className="usage-figures">
        <Figure label="Requests today" value={requests.today} />
        <Figure label="Last 7 days" value={requests.week} />
        <Figure label="Last 30 days" value={requests.month} />
        <Figure label="Accounts" value={people.accounts} note={`${count(people.new_accounts)} new in ${range} days`} />
        <Figure label="Active keys" value={people.keys} note={`${count(people.new_keys)} new in ${range} days`} />
      </dl>

      <ReviewQueue review={usage.review} />

      <fieldset className="usage-range">
        <legend>Show the last</legend>
        {RANGES.map((days) => (
          <button key={days} type="button" aria-pressed={days === range} onClick={() => setRange(days)}>
            {days} days
          </button>
        ))}
      </fieldset>

      <section>
        <h2>Requests per day</h2>
        <DailyChart days={usage.daily} />
      </section>

      <div className="usage-pair">
        <section>
          <h2>Who is calling</h2>
          <Callers callers={usage.callers} />
        </section>
        <section>
          <h2>What went wrong</h2>
          <Failures failures={usage.failures} />
        </section>
      </div>

      <section>
        <h2>Searches that found nothing</h2>
        <p className="usage-note">What people looked for and we don't have. Their words and location aren't saved.</p>
        <EmptySearches searches={usage.empty_searches} />
      </section>

      <section>
        <h2>Accounts</h2>
        <p className="usage-note">
          Each person can make {count(usage.limits.per_minute)} requests a minute and {count(usage.limits.per_day)} a day, shared by
          all their keys.
        </p>
        <Accounts accounts={usage.accounts} limits={usage.limits} />
      </section>

      <section>
        <h2>Without a key</h2>
        <p className="usage-note">
          {count(usage.visitors.total)} different visitors in {range} days, {count(usage.visitors.today)} today. Addresses are removed
          after 30 days; after that you'll see a code instead.
        </p>
        <Visitors visitors={usage.visitors.top} />
        <p className="usage-credit">
          Network names: <a href="https://db-ip.com">IP Geolocation by DB-IP</a>
        </p>
      </section>

      <section>
        <h2>Endpoints</h2>
        <Endpoints endpoints={usage.endpoints} />
      </section>
    </div>
  );
}
