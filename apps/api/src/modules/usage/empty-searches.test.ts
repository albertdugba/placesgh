import { describe, expect, it } from 'vitest';
import { emptySearchOf } from './empty-searches';

describe('emptySearchOf', () => {
  it('keeps what and where, and drops the words and the location', () => {
    const search = emptySearchOf({ q: 'my private search', near: '5.6,-0.2' }, { category: 'health.pharmacy', districtId: 'gh_ds_1' });

    expect(search).toEqual({ categories: 'health.pharmacy', regionId: '', districtId: 'gh_ds_1', searchedBy: 'name' });
  });

  it('treats the same kinds in another order as one search', () => {
    const search = emptySearchOf({}, { categories: ['health.polyclinic', 'health.clinic', 'health.clinic'] });

    expect(search?.categories).toBe('health.clinic,health.polyclinic');
  });

  it('marks searches narrowed by extra filters, which may not mean missing data', () => {
    expect(emptySearchOf({}, { category: 'health.hospital', attributeIn: { ownership: ['mission'] } })?.searchedBy).toBe('filters');
    expect(emptySearchOf({}, { category: 'health.hospital', attributeIn: {} })?.searchedBy).toBe('area');
  });

  it('ignores the end of a list and checks for recent changes', () => {
    expect(emptySearchOf({ cursor: 'abc' }, {})).toBeNull();
    expect(emptySearchOf({ cursor: 'abc', q: 'clinic' }, {})?.searchedBy).toBe('name');
    expect(emptySearchOf({ updated_since: '2027-01-01' }, {})).toBeNull();
  });
});
