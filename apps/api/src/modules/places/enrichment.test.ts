import assert from 'node:assert/strict';
import { test } from 'vitest';
import { enrichment } from './enrichment';
import { ListPlacesQuery } from './schemas';

test('legacy contacts are promoted without changing the source attributes', () => {
  const legacy = { phone: '0300000000', email: 'office@example.org', opening_hours: 'Mo-Fr 08:00-17:00', custom: 7 };
  assert.deepEqual(enrichment(legacy, null), {
    contacts: { phones: [{ number: legacy.phone }], emails: [legacy.email] },
    opening_hours: legacy.opening_hours,
  });
  assert.equal(legacy.custom, 7);
});

test('keeps every phone number and email when a place has several', () => {
  const several = { phone: ['+233302664910', '+233302664911'], email: ['a@example.org', 'not an email'] };
  assert.deepEqual(enrichment(several, null), {
    contacts: { phones: [{ number: '+233302664910' }, { number: '+233302664911' }], emails: ['a@example.org'] },
  });
});

test('missing and invalid optional fields do not produce empty placeholders', () => {
  assert.deepEqual(enrichment({ contacts: { website: 'javascript:bad' }, services: [null, { id: 'bad id' }] }, null), {});
});

test('keeps service details and deduplicates the licensed primary image', () => {
  const image = { url: 'https://example.org/img.jpg', source: 'wikimedia', license: 'CC BY', attribution: 'Photographer' };
  const services = [{ id: 'blood_donation', appointment_required: false }];
  assert.deepEqual(enrichment({ images: [image], services }, image), { images: [image], services });
});

test('new categories and exact service IDs are available on the shared query', () => {
  for (const category of ['government.nia', 'utility.payment_point', 'health.blood_donation']) {
    const query = ListPlacesQuery.parse({ category, service: 'blood_donation' });
    assert.equal(query.service, 'blood_donation');
  }
  for (const service of ['', '*', 'bad id', 'a'.repeat(81)]) assert.equal(ListPlacesQuery.safeParse({ service }).success, false);
});
