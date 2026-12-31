import { DANSSHIP_ERROR_CODE, DansshipAPIError } from '@core/api';

import type { Translate } from '@core/translate.types';

const ERROR_KEYS: Partial<Record<string, string>> = {
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_SLOT_CONFLICT]: 'slotConflict',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_OUTSIDE_AVAILABILITY]: 'slotConflict',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_INVALID_DATES]: 'invalidDates',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_DATES_COUNT_CHANGED]: 'invalidDates',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_TOTAL_LOCKED]: 'totalLocked',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_NO_BALANCE]: 'noBalance',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_INVALID_DUE_DATE]: 'invalidDueDate',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_INVALID_STATE_TRANSITION]: 'alreadyCancelled',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_NOTHING_TO_PAY]: 'nothingToPay',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_PAYMENT_CHANGED]: 'paymentChanged',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_PAYMENT_CONFLICT]: 'cashConflict',
  [DANSSHIP_ERROR_CODE.PAYMENT_UNDER_REVIEW]: 'underReview',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_REQUEST_NOT_FOUND]: 'notFound',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_SPACE_NOT_FOUND]: 'notFound',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_AVAILABILITY_BLOCK_NOT_FOUND]: 'notFound',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_INVALID_AVAILABILITY_BLOCK]: 'invalidHours',
  [DANSSHIP_ERROR_CODE.INTERNAL_RESERVED_USE_NOT_FOUND]: 'notFound',
  [DANSSHIP_ERROR_CODE.INTERNAL_RESERVED_USE_INVALID_REQUEST]: 'pastHours',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_PERSON_NOT_FOUND]: 'personNotFound',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_INVALID_TAX_TYPE]: 'invalidTax',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_INVALID_SPACE_GROUP]: 'invalidGroup',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_SPACE_GROUP_NAME_TAKEN]: 'groupNameTaken',
};

/** Trying again can't work: the rental already changed. */
const FINAL_CODES: Array<string> = [
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_NOTHING_TO_PAY,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_PAYMENT_CHANGED,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_PAYMENT_CONFLICT,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_INVALID_STATE_TRANSITION,
  DANSSHIP_ERROR_CODE.PAYMENT_UNDER_REVIEW,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_TOTAL_LOCKED,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_NO_BALANCE,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_REQUEST_NOT_FOUND,
];

function errorCode(error: unknown): string {
  return error instanceof DansshipAPIError ? String(error.body?.error_code ?? '') : '';
}

export function isFinalError(error: unknown): boolean {
  return FINAL_CODES.includes(errorCode(error));
}

/** No known answer from the API: the change may have been saved anyway. */
export function isUnknownResult(error: unknown): boolean {
  return !(errorCode(error) in ERROR_KEYS);
}

export function rentalAdminErrorText(error: unknown, t: Translate): string {
  return t(`studioRental:admin.errors.${ERROR_KEYS[errorCode(error)] ?? 'generic'}`);
}
