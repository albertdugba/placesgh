import assert from 'node:assert/strict';
import { test } from 'vitest';
import { namesInstitution, spellOutSchool } from './school-search';

test('spells out the short forms people type for a school', () => {
  assert.equal(spellOutSchool('Presby Boys SHS'), 'Presbyterian Boys Senior High School');
  assert.equal(spellOutSchool('tema s.h.s.'), 'tema Senior High School');
});

test('leaves a church search alone', () => {
  assert.equal(spellOutSchool('presby osu'), null);
});

test('tells a church school from a church', () => {
  assert.equal(namesInstitution('SDA Senior High Koforidua'), true);
  assert.equal(namesInstitution('sda koforidua'), false);
});
