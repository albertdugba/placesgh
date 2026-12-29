/** Whether a day is a public holiday. `maybe` is for days that wait for an announcement. */
export type Holiday = 'yes' | 'maybe' | 'no';

type FixedHoliday = { month: number; day: number; staysMidweek?: boolean };

const DAY_MS = 86_400_000;
const SUNDAY = 0;
const MONDAY = 1;
const FRIDAY = 5;
const SATURDAY = 6;

const FIXED: FixedHoliday[] = [
  { month: 1, day: 1 },
  { month: 1, day: 7 },
  { month: 3, day: 6 },
  { month: 5, day: 1 },
  { month: 7, day: 1 },
  { month: 9, day: 21 },
  { month: 12, day: 25, staysMidweek: true },
  { month: 12, day: 26, staysMidweek: true },
];

const EXPECTED_EID = ['2027-03-09', '2027-03-10', '2027-03-11', '2027-05-17'];

/** What the Ministry of the Interior has announced, by date. It overrides everything else here. */
const ANNOUNCED: Record<string, Holiday> = {};

export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);

const dayKey = (date: Date) => date.toISOString().slice(0, 10);

const utcDay = (year: number, month: number, day: number) => new Date(Date.UTC(year, month - 1, day));

function easterSunday(year: number) {
  const golden = year % 19;
  const century = Math.floor(year / 100);
  const skipped = century - Math.floor(century / 4) - Math.floor((8 * century + 13) / 25);
  const moon = (skipped + 19 * golden + 15) % 30;
  const fullMoon = moon - (moon > 28 || (moon === 28 && golden > 10) ? 1 : 0);
  const weekday = (year + Math.floor(year / 4) + fullMoon + 2 - century + Math.floor(century / 4)) % 7;

  return addDays(utcDay(year, 3, 28), fullMoon - weekday);
}

function farmersDay(year: number) {
  const first = utcDay(year, 12, 1);

  return addDays(first, (FRIDAY - first.getUTCDay() + 7) % 7);
}

function datesFor(year: number, { month, day, staysMidweek }: FixedHoliday): [string, Holiday][] {
  const date = utcDay(year, month, day);
  const weekday = date.getUTCDay();

  if (weekday === MONDAY || weekday === FRIDAY) return [[dayKey(date), 'yes']];

  const isWeekend = weekday === SATURDAY || weekday === SUNDAY;
  if (staysMidweek && !isWeekend) return [[dayKey(date), 'yes']];

  const movesTo = isWeekend ? MONDAY + 7 : FRIDAY;

  return [
    [dayKey(date), 'maybe'],
    [dayKey(addDays(date, (movesTo - weekday) % 7)), 'maybe'],
  ];
}

function holidaysIn(year: number): Map<string, Holiday> {
  const easter = easterSunday(year);
  const certain = [addDays(easter, -2), addDays(easter, 1), farmersDay(year)].map(dayKey);

  return new Map<string, Holiday>([
    ...EXPECTED_EID.map((day): [string, Holiday] => [day, 'maybe']),
    ...FIXED.flatMap((holiday) => datesFor(year, holiday)).toSorted(([, first], [, second]) => first.localeCompare(second)),
    ...certain.map((day): [string, Holiday] => [day, 'yes']),
    ...Object.entries(ANNOUNCED),
  ]);
}

const years = new Map<number, Map<string, Holiday>>();

/** Ghana keeps UTC all year, so the UTC date is the date in Ghana. */
export function holidayOn(date: Date): Holiday {
  const year = date.getUTCFullYear();
  if (!years.has(year)) years.set(year, holidaysIn(year));

  return years.get(year)!.get(dayKey(date)) ?? 'no';
}
