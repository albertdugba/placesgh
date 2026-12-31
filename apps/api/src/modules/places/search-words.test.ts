import assert from 'node:assert/strict';
import { test } from 'vitest';
import { searchWords } from './search-words';

test('ignores punctuation between words', () => {
  assert.deepEqual(searchWords('SDA Senior High, Koforidua'), ['sda', 'senior', 'high', 'koforidua']);
});

test('leaves searches the name index cannot narrow to the other matches', () => {
  assert.deepEqual(searchWords('st jo'), []);
  assert.deepEqual(searchWords('prempeh'), []);
});
