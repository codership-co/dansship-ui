import { afterEach, describe, expect, it } from 'vitest';

import { readGuestPass, saveGuestPass } from './guest-pass';

describe('guest pass storage', () => {
  afterEach(() => sessionStorage.clear());

  it('keeps the pass of each purchase for this tab', () => {
    saveGuestPass('intent-1', {
      pass: 'p1',
      expiresAt: '2099-01-01T00:00:00Z',
      email: 'a@x.com',
      tickets: false,
      inbox: null,
    });

    expect(readGuestPass('intent-1')?.pass).toBe('p1');
    expect(readGuestPass('intent-2')).toBeNull();
  });

  it('forgets an expired pass', () => {
    saveGuestPass('intent-1', {
      pass: 'p1',
      expiresAt: '2026-12-09T10:00:00Z',
      email: 'a@x.com',
      tickets: false,
      inbox: null,
    });

    expect(readGuestPass('intent-1', new Date('2026-12-09T10:00:01Z'))).toBeNull();
    expect(sessionStorage.length).toBe(0);
  });
});
