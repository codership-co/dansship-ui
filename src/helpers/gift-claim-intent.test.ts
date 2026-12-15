import { beforeEach, describe, expect, it } from 'vitest';

import {
  consumePendingGiftClaim,
  getPendingGiftClaim,
  giftClaimKeyFromSearch,
  giftClaimSearch,
  setPendingGiftClaim,
} from './gift-claim-intent';

describe('gift claim intent', () => {
  beforeEach(() => sessionStorage.clear());

  it('keeps a card code and an email token apart', () => {
    setPendingGiftClaim({ kind: 'code', value: 'abc' });
    expect(getPendingGiftClaim()).toEqual({ kind: 'code', value: 'abc' });

    setPendingGiftClaim({ kind: 'token', value: 'tok' });
    expect(consumePendingGiftClaim()).toEqual({ kind: 'token', value: 'tok' });
    expect(getPendingGiftClaim()).toBeNull();
  });

  it('reads a value stored before the card code as a token', () => {
    sessionStorage.setItem('pending_gift_claim_token', 'old-token');
    expect(getPendingGiftClaim()).toEqual({ kind: 'token', value: 'old-token' });
  });

  it('builds and reads the gift page query', () => {
    expect(giftClaimSearch({ kind: 'code', value: 'a b' })).toBe('?code=a%20b');
    expect(giftClaimKeyFromSearch(new URLSearchParams('code=xyz'))).toEqual({ kind: 'code', value: 'xyz' });
    expect(giftClaimKeyFromSearch(new URLSearchParams('token=t&code=c'))).toEqual({ kind: 'token', value: 't' });
    expect(giftClaimKeyFromSearch(new URLSearchParams(''))).toBeNull();
  });
});
