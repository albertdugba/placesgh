import { describe, expect, it } from 'vitest';
import { isAdmin } from './require-admin';

const owner = { email: 'Owner@example.com', emailVerified: true };

describe('isAdmin', () => {
  it('lets in a listed email, whatever its capitals', () => {
    expect(isAdmin(owner, ['owner@example.com'])).toBe(true);
  });

  it('turns away other accounts, unverified emails and everyone when no owner is set', () => {
    expect(isAdmin({ ...owner, email: 'other@example.com' }, ['owner@example.com'])).toBe(false);
    expect(isAdmin({ ...owner, emailVerified: false }, ['owner@example.com'])).toBe(false);
    expect(isAdmin(undefined, ['owner@example.com'])).toBe(false);
    expect(isAdmin(owner, [])).toBe(false);
  });
});
