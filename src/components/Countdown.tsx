import { useEffect, useState } from 'react';
import { party } from '../../config/party.config';
import { zonedInstant } from '../../config/schema';

const { date, startTime, timeZone } = party.event;
const partyStart = date && startTime && timeZone ? zonedInstant(date, startTime, timeZone) : null;
/** Until the party's time is known, count to something certain: midnight, 1 January 2027, where the guest is. */
const target = partyStart ?? new Date(2027, 0, 1);

export function Countdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const left = Math.floor((target.getTime() - now) / 1000);
  if (left <= 0) return <p className="countdown-done">{partyStart ? 'The celebration has begun!' : 'Καλή Χρονιά! 2027 is here.'}</p>;
  const units = [
    [Math.floor(left / 86400), 'day'], [Math.floor(left / 3600) % 24, 'hour'],
    [Math.floor(left / 60) % 60, 'minute'], [left % 60, 'second'],
  ] as const;
  return (
    <div className="countdown">
      <h3>{partyStart ? 'Until we celebrate' : 'Until 2027'}</h3>
      <dl role="timer" aria-live="off">
        {units.map(([n, unit]) => (
          <div key={unit}>
            <dd>{String(n).padStart(2, '0')}</dd>
            <dt>{n === 1 ? unit : `${unit}s`}</dt>
          </div>
        ))}
      </dl>
    </div>
  );
}
