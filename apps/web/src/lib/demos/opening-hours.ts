import { addDays, type Holiday, holidayOn } from './holidays';

type Opening = { open: boolean; text: string };

type Rule = { days: number[]; opens: number; closes: number };

type Schedule = { rules: Rule[]; closedOnHolidays: boolean };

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
  if (minutes % MIDNIGHT === 0) return 'midnight';

  const hour = Math.floor(minutes / 60) % 24;
  const past = minutes % 60;

  return `${hour % 12 || 12}${past ? `:${String(past).padStart(2, '0')}` : ''}${hour < 12 ? 'am' : 'pm'}`;
}

const MAY_BE_CLOSED: Opening = { open: false, text: 'Holiday, may be closed' };

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const ruleFor = ({ rules }: Schedule, day: Date) => rules.findLast(({ days }) => days.includes(day.getUTCDay()));

function readSchedule(hours: string): Schedule | null {
  const parts = hours
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);
  const rules = parts.filter((part) => !CLOSED_ON_HOLIDAYS.test(part)).map(toRule);
  if (!rules.length || rules.includes(null)) return null;

  return { rules: rules as Rule[], closedOnHolidays: rules.length < parts.length };
}

function holidayFor({ closedOnHolidays }: Schedule, day: Date): Holiday {
  const holiday = holidayOn(day);

  return holiday === 'yes' && !closedOnHolidays ? 'maybe' : holiday;
}

function closedUntilNext(schedule: Schedule, now: Date): Opening {
  for (let ahead = 1; ahead < 7; ahead += 1) {
    const day = addDays(now, ahead);
    const rule = ruleFor(schedule, day);
    const holiday = holidayFor(schedule, day);
    if (!rule || holiday === 'yes') continue;
    if (holiday === 'maybe') break;

    return { open: false, text: `Closed, opens ${clock(rule.opens)} ${ahead === 1 ? 'tomorrow' : DAY_NAMES[day.getUTCDay()]}` };
  }

  return { open: false, text: 'Closed now' };
}

/** Reads the common OpenStreetMap forms, like "Mo-Fr 08:00-17:00; Sa 09:00-12:00". Anything it is unsure of is null. */
export function openingAt(hours: unknown, now: Date): Opening | null {
  if (typeof hours !== 'string') return null;
  if (hours === '24/7') return { open: true, text: 'Open 24 hours' };

  const schedule = readSchedule(hours);
  if (!schedule) return null;

  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  const today = ruleFor(schedule, now);
  const holiday = holidayFor(schedule, now);

  if (!today || holiday === 'yes' || minutes >= today.closes) return closedUntilNext(schedule, now);
  if (holiday === 'maybe') return MAY_BE_CLOSED;
  if (minutes < today.opens) return { open: false, text: `Closed, opens ${clock(today.opens)}` };
  if (today.opens === 0 && today.closes === MIDNIGHT) return { open: true, text: 'Open all day' };

  return { open: true, text: `Open until ${clock(today.closes)}` };
}
