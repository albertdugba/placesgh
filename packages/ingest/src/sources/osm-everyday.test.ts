import assert from 'node:assert/strict';
import { describe, test } from 'vitest';
import type { SourceRecord } from '../define-source';
import { describeSchool } from './osm-education';
import { describeEveryday, withoutRepeats } from './osm-everyday';
import type { Tags } from './osm-records';

const categoryOf = (tags: Tags) => describeEveryday(tags)?.category ?? null;

describe('describeEveryday', () => {
  test.each<[Tags, string]>([
    [{ tourism: 'hostel', name: 'Russian Lodge Hostel' }, 'education.hostel'],
    [{ leisure: 'garden', name: 'Aburi Botanic Gardens' }, 'civic.park'],
    [{ amenity: 'community_centre', name: 'Enchi Community Centre' }, 'civic.community_centre'],
  ])('keeps %o', (tags, category) => {
    assert.equal(categoryOf(tags), category);
  });

  test.each<Tags>([
    { tourism: 'hostel', name: 'Hostel' },
    { tourism: 'hostel', name: 'Wli Waterfall Inn' },
    { amenity: 'community_centre', name: 'Mensahkrom' },
    { amenity: 'cinema', name: 'I don’t know' },
    { amenity: 'theatre', name: 'Surgical Theatre' },
    { leisure: 'park', name: 'Asempaneye School park' },
    { leisure: 'park', name: 'Tony Park', access: 'private' },
  ])('leaves out %o', (tags) => {
    assert.equal(categoryOf(tags), null);
  });

  test.each<Tags>([
    { amenity: 'community_centre', tourism: 'hotel', name: 'Eusbett Hall' },
    { leisure: 'park', tourism: 'attraction', name: 'Kwame Nkrumah Memorial Park' },
    { amenity: 'community_centre', name: 'Code Coast Africa Central Tech Hub' },
  ])('leaves %o to the importer that owns it', (tags) => {
    assert.equal(categoryOf(tags), null);
  });

  test('keeps useful details only', () => {
    const place = describeEveryday({ tourism: 'hostel', name: 'Evandy Hostel', rooms: '40', internet_access: 'wlan', source: 'x' });

    assert.deepEqual(place?.attributes, { rooms: '40', internet_access: 'wlan' });
  });
});

describe('withoutRepeats', () => {
  const record = (over: Partial<SourceRecord>): SourceRecord => ({
    sourceId: 'node/1',
    name: 'Efua Sutherland Children’s Park',
    category: 'civic.park',
    location: { lat: 6.6826, lng: -1.6054 },
    raw: { leisure: 'park' },
    ...over,
  });

  test('keeps the more detailed of a point and an outline', () => {
    const outline = record({
      sourceId: 'way/2',
      location: { lat: 6.6836, lng: -1.6054 },
      raw: { leisure: 'park', operator: 'AMA' },
    });

    assert.deepEqual(withoutRepeats([record({}), outline]), [outline]);
  });

  test('keeps branches of one chain apart', () => {
    const branch = record({ sourceId: 'node/3', location: { lat: 6.7, lng: -1.6054 } });

    assert.equal(withoutRepeats([record({}), branch]).length, 2);
  });
});

test('a school keeps its church body and whether it charges', () => {
  const school = describeSchool({ amenity: 'school', name: 'Holy Trinity School', denomination: 'roman_catholic', fee: 'yes' });

  assert.equal(school?.attributes.denomination, 'catholic');
  assert.equal(school?.attributes.fee, 'yes');
});
