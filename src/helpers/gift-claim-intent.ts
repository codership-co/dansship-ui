import type { GiftClaimKey } from '@core/api';

/**
 * The gift a person was looking at when she went to sign in, so she comes back
 * to it (ADR-074). Opened from the email (token) or the card QR (code).
 * Values stored before the code existed are plain tokens.
 */
const PENDING_GIFT_CLAIM_KEY = 'pending_gift_claim_token';
const CODE_PREFIX = 'code:';

export const setPendingGiftClaim = (key: GiftClaimKey) => {
  sessionStorage.setItem(PENDING_GIFT_CLAIM_KEY, key.kind === 'code' ? `${CODE_PREFIX}${key.value}` : key.value);
};

export const getPendingGiftClaim = (): GiftClaimKey | null => {
  const stored = sessionStorage.getItem(PENDING_GIFT_CLAIM_KEY);

  if (!stored) {
    return null;
  }

  return stored.startsWith(CODE_PREFIX)
    ? { kind: 'code', value: stored.slice(CODE_PREFIX.length) }
    : { kind: 'token', value: stored };
};

export const clearPendingGiftClaim = () => {
  sessionStorage.removeItem(PENDING_GIFT_CLAIM_KEY);
};

export const consumePendingGiftClaim = (): GiftClaimKey | null => {
  const key = getPendingGiftClaim();
  clearPendingGiftClaim();

  return key;
};

/** Query string of the gift page for a key: `?token=…` or `?code=…`. */
export const giftClaimSearch = (key: GiftClaimKey) => `?${key.kind}=${encodeURIComponent(key.value)}`;

/** The key in the gift page URL; the token wins if both are present. */
export const giftClaimKeyFromSearch = (params: URLSearchParams): GiftClaimKey | null => {
  const token = params.get('token');

  if (token) {
    return { kind: 'token', value: token };
  }

  const code = params.get('code');

  return code ? { kind: 'code', value: code } : null;
};
