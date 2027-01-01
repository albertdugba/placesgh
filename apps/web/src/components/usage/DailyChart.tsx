import { useState } from 'react';
import { count, type Day, roundUp, shortDate } from '../../lib/usage';

const LABELS = 6;

export default function DailyChart({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null);
  const top = roundUp(Math.max(...days.map((day) => day.requests)));
  const labelEvery = Math.ceil(days.length / LABELS);
  const shown = active === null ? null : days[active];

  return (
    <>
      <div className="usage-chart" role="img" aria-label="Requests per day. The same numbers are in the table below.">
        {[top, top / 2, 0].map((value) => (
          <div key={value} className="usage-gridline" style={{ bottom: `${(value / top) * 100}%` }}>
            <span>{count(value)}</span>
          </div>
        ))}
        <div className="usage-bars" onPointerLeave={() => setActive(null)}>
          {days.map((day, index) => (
            <div
              key={day.day}
              className="usage-column"
              onPointerEnter={() => setActive(index)}
              data-active={active === index || undefined}
            >
              <i style={{ height: `${(day.requests / top) * 100}%` }} />
              {(days.length - 1 - index) % labelEvery === 0 ? <span className="usage-day">{shortDate(day.day)}</span> : null}
            </div>
          ))}
        </div>
        {shown && active !== null ? (
          <div className="usage-tip" style={{ left: `clamp(70px, ${((active + 0.5) / days.length) * 100}%, calc(100% - 70px))` }}>
            <strong>{count(shown.requests)}</strong> {shortDate(shown.day)}
          </div>
        ) : null}
      </div>
      <details className="usage-numbers">
        <summary>Show as a table</summary>
        <table>
          <thead>
            <tr>
              <th>Day</th>
              <th className="num">Requests</th>
            </tr>
          </thead>
          <tbody>
            {days.toReversed().map((day) => (
              <tr key={day.day}>
                <td>{shortDate(day.day)}</td>
                <td className="num">{count(day.requests)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
