import { expect, test } from 'vitest';
import { openingAt } from './opening-hours';

const POST_OFFICE = 'Mo-Fr 08:00-17:00; PH off';
const LIBRARY = 'Mo-Fr 09:00-18:00; Sa 09:00-14:00';

test.each([
  ['a weekday afternoon', POST_OFFICE, '2027-01-12T14:00Z', 'Open until 5pm'],
  ['closing time', POST_OFFICE, '2027-01-12T17:00Z', 'Closed, opens 8am tomorrow'],
  ['a weekday night', POST_OFFICE, '2027-01-12T22:00Z', 'Closed, opens 8am tomorrow'],
  ['before opening', POST_OFFICE, '2027-01-13T03:00Z', 'Closed, opens 8am'],
  ['Friday night', POST_OFFICE, '2027-01-15T22:00Z', 'Closed, opens 8am Monday'],
  ['Sunday', POST_OFFICE, '2027-01-17T11:00Z', 'Closed, opens 8am tomorrow'],
  ['the night before New Year', POST_OFFICE, '2026-12-31T22:00Z', 'Closed, opens 8am Monday'],
  ["New Year's Day", POST_OFFICE, '2027-01-01T11:00Z', 'Closed, opens 8am Monday'],
  ['the night before Good Friday', POST_OFFICE, '2027-03-25T22:00Z', 'Closed, opens 8am Tuesday'],
  ['the night before a day that may be a holiday', POST_OFFICE, '2027-01-06T22:00Z', 'Closed now'],
  ['a day that may be a holiday', POST_OFFICE, '2027-01-07T11:00Z', 'Holiday, may be closed'],
  ['a holiday, with no word on holidays', LIBRARY, '2027-01-01T11:00Z', 'Holiday, may be closed'],
  ['Friday night, open on Saturday', LIBRARY, '2027-01-15T22:00Z', 'Closed, opens 9am tomorrow'],
  ['a round-the-clock counter on a holiday', '24/7', '2027-01-01T11:00Z', 'Open 24 hours'],
])('%s', (_, hours, now, text) => {
  expect(openingAt(hours, new Date(now))?.text).toBe(text);
});

test.each(['sunrise-sunset', '"by appointment"', 'Mo-Fr 08:00-05:00', undefined])('says nothing when unsure: %s', (hours) => {
  expect(openingAt(hours, new Date('2027-01-12T14:00Z'))).toBeNull();
});
