import { DansshipAPIError } from '@core/api';

import type { TFunction } from 'i18next';

const GIFT_ERROR_LOCALE_KEYS: Record<string, string> = {
  GIFT_EMAIL_MISMATCH: 'emailMismatch',
  GIFT_CLAIM_EXPIRED: 'claimExpired',
  GIFT_CLAIM_TOKEN_INVALID: 'claimInvalid',
  GIFT_CARD_NOT_FOUND: 'claimInvalid',
  GIFT_CLAIM_INVALID_QUERY: 'claimInvalid',
  GIFT_ALREADY_CLAIMED: 'claimAlreadyClaimed',
  GIFT_NOT_CLAIMABLE: 'claimNotClaimable',
  GIFT_CARD_NOT_AVAILABLE: 'cardNotAvailable',
  GIFT_SEND_DATE_OUT_OF_RANGE: 'sendDate.outOfRange',
  GIFT_DELIVERY_LOCKED: 'sendDate.locked',
  GIFT_INVALID_RECIPIENT: 'invalidRecipient',
};

/** Spanish copy for a gift error code; a generic message otherwise. */
export function giftErrorMessage(error: unknown, t: TFunction, fallbackKey = 'gifts:claimFailed'): string {
  if (error instanceof DansshipAPIError) {
    const localeKey = GIFT_ERROR_LOCALE_KEYS[String(error.body.error_code)];

    if (localeKey) {
      return t(`gifts:${localeKey}`);
    }
  }

  return t(fallbackKey);
}

/** The card's «De»: the sender's name, or «Alguien especial». */
export function giftSenderLabel(
  gift: { is_anonymous: boolean; sender_display_name: string | null },
  t: TFunction,
): string {
  const name = gift.sender_display_name?.trim();

  return gift.is_anonymous || !name ? t('gifts:card.anonymousSender') : name;
}

/** «Mix x16 · 16 clases». */
export function giftPlanLine(gift: { plan_name: string; classes_included?: number | null }, t: TFunction): string {
  return gift.classes_included
    ? `${gift.plan_name} · ${t('gifts:classesCount', { count: gift.classes_included })}`
    : gift.plan_name;
}
