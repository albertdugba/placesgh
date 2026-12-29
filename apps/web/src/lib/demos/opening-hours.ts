type Opening = { open: boolean; text: string };

type Rule = { days: number[]; opens: number; closes: number };

const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const RULE = /^([A-Z][a-z](?:-[A-Z][a-z])?(?:,[A-Z][a-z](?:-[A-Z][a-z])?)*) (\d\d):(\d\d)-(\d\d):(\d\d)$/;

const CLOSED_ON_HOLIDAYS = /^PH off$/;

function daysIn(range: string) {
  const [first, last = first] = range.split('-').map((day) => DAYS.indexOf(day));
  const count = ((last! - first! + 7) % 7) + 1;

  return Array.from({ length: count }, (_, index) => (first! + index) % 7);
}

function toRule(text: string): Rule | null {
  const match = RULE.exec(text);
  if (!match) return null;

  const [hour, minute, endHour, endMinute] = match.slice(2).map(Number);
  const rule = {
    days: match[1]!.split(',').flatMap(daysIn),
    opens: hour! * 60 + minute!,
    closes: endHour! * 60 + endMinute!,
  };

  return rule.closes > rule.opens ? rule : null;
}

const MIDNIGHT = 24 * 60;

function clock(minutes: number) {
  if (minutes === MIDNIGHT) return 'midnight';

  const hour = Math.floor(minutes / 60) % 24;
  const past = minutes % 60;

  return `${hour % 12 || 12}${past ? `:${String(past).padStart(2, '0')}` : ''}${hour < 12 ? 'am' : 'pm'}`;
}

/** Reads the common OpenStreetMap forms, like "Mo-Fr 08:00-17:00; Sa 09:00-12:00". Anything it is unsure of is null. */
export function openingAt(hours: unknown, now: Date): Opening | null {
  if (typeof hours !== 'string') return null;
  if (hours === '24/7') return { open: true, text: 'Open 24 hours' };

  const parts = hours.split(';').map((part) => part.trim());
  const rules = parts.filter((part) => part && !CLOSED_ON_HOLIDAYS.test(part)).map(toRule);
  if (!rules.length || rules.includes(null)) return null;

  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  const today = (rules as Rule[]).findLast(({ days }) => days.includes(now.getUTCDay()));

  if (!today || minutes >= today.closes) return { open: false, text: 'Closed now' };
  if (minutes < today.opens) return { open: false, text: `Opens ${clock(today.opens)}` };

  if (today.opens === 0 && today.closes === MIDNIGHT) return { open: true, text: 'Open all day' };

  return { open: true, text: `Open until ${clock(today.closes)}` };
}
