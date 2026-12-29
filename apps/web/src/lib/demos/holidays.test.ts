import { expect, test } from 'vitest';
import { holidayOn } from './holidays';

const on = (day: string) => holidayOn(new Date(`${day}T12:00:00Z`));

test.each([
  '2027-01-01',
  '2027-03-26',
  '2027-03-29',
  '2027-12-03',
  '2026-04-03',
  '2026-04-06',
  '2026-12-04',
  '2028-04-14',
  '2028-04-17',
])('%s is certainly a holiday', (day) => expect(on(day)).toBe('yes'));

test.each([
  ['Constitution Day, a Thursday', '2027-01-07', '2027-01-08'],
  ['Independence Day, a Saturday', '2027-03-06', '2027-03-08'],
  ["Founder's Day, a Tuesday", '2027-09-21', '2027-09-24'],
  ['Boxing Day, a Sunday', '2027-12-26', '2027-12-27'],
])('%s, may move', (_, date, moved) => {
  expect(on(date)).toBe('maybe');
  expect(on(moved)).toBe('maybe');
});

test('Christmas stays put in the middle of the week', () => {
  expect(on('2029-12-25')).toBe('yes');
  expect(on('2029-12-28')).toBe('no');
});

test('days that are no longer holidays are ordinary days', () => {
  expect(on('2027-05-25')).toBe('no');
  expect(on('2027-08-04')).toBe('no');
});
