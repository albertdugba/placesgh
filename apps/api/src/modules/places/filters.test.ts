import assert from 'node:assert/strict';
import { and } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { test } from 'vitest';
import { filterConditions, publishedLocationCondition } from './filters';

const dialect = new PgDialect();

test('normal results exclude single-source, unreviewed Overture coordinates', () => {
  const query = dialect.sqlToQuery(and(...filterConditions({}))!);

  assert.match(query.sql, /"places"\."verification" <> 'unverified' OR/);
  assert.match(query.sql, /bool_and\(source\.source = 'overture'\) FROM place_sources source/);
  assert.match(query.sql, /IS NOT TRUE/);
  assert.deepEqual(query.params, ['active']);
});

test('include_unverified removes the publication gate', () => {
  const query = dialect.sqlToQuery(and(...filterConditions({ includeUnverified: true }))!);

  assert.doesNotMatch(query.sql, /place_sources source/);
  assert.deepEqual(query.params, ['active']);
});

test('a place detail uses the same coordinate-publication rule', () => {
  const query = dialect.sqlToQuery(publishedLocationCondition());

  assert.match(query.sql, /"places"\."verification" <> 'unverified' OR/);
  assert.match(query.sql, /IS NOT TRUE/);
  assert.deepEqual(query.params, []);
});

test('matches an exact postcode including leading zeros and keeps full address filters', () => {
  const q = dialect.sqlToQuery(and(...filterConditions({ postcode: 'AKW004', digitalAddress: 'AKW-004-1234' }))!);
  assert.ok(q.params.includes('AKW004'));
  assert.ok(q.params.includes('AKW-004-1234'));
  assert.doesNotMatch(q.sql, /LIKE/);
});

test('service matches an exact ID even when the service includes metadata', () => {
  const query = dialect.sqlToQuery(and(...filterConditions({ service: 'blood_donation' }))!);
  assert.match(query.sql, /->'services' @>/);
  assert.ok(query.params.includes('[{"id":"blood_donation"}]'));
});
