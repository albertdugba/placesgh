import { categories } from '@placesgh/categories';
import { expect, it } from 'vitest';
import { categoryGuide } from './category-guide';

it('links every registered category once under a browse heading', () => {
  const guide = categoryGuide('https://api.placesgh.dev');
  const ids = [...guide.matchAll(/\/v1\/places\?category=([\w.]+)/g)].map((match) => match[1]);
  expect(ids.filter((id) => id?.includes('.')).sort()).toEqual(categories.map(({ id }) => id).sort());
  expect(guide).toContain('places?category=utility)');
  expect(guide).toContain('## Utilities and payment points');
  expect(guide).toContain('## Food and drink');
  expect(guide).toContain('## Sports and fitness');
});
