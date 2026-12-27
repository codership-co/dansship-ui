import { DANSSHIP_ERROR_CODE, DansshipAPIError } from '@core/api';

import type { Translate } from '@core/translate.types';

const ERROR_KEYS: Partial<Record<string, string>> = {
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_LEAD_TIME_REQUIRED]: 'leadTime',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_SPACE_NOT_FOUND]: 'notConfigured',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_RATE_NOT_CONFIGURED]: 'notConfigured',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_MIXED_TAXES]: 'mixedTaxes',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_NOT_ENOUGH_UNITS]: 'notEnoughUnits',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_INVALID_DATES]: 'invalidDates',
  [DANSSHIP_ERROR_CODE.STUDIO_RENTAL_SPLIT_NOT_AVAILABLE]: 'splitNotAvailable',
};

const TAKEN_CODES: Array<string> = [
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_SLOT_CONFLICT,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_OUTSIDE_AVAILABILITY,
];

function errorCode(error: unknown): string {
  return error instanceof DansshipAPIError ? String(error.body?.error_code ?? '') : '';
}

/** The API never answered: the rental may have been created. */
export function isLostAnswer(error: unknown): boolean {
  return !(error instanceof DansshipAPIError);
}

/** Someone took the schedule between choosing it and booking it. */
export function isScheduleTaken(error: unknown): boolean {
  return TAKEN_CODES.includes(errorCode(error));
}

export function isSplitNotAvailable(error: unknown): boolean {
  return errorCode(error) === DANSSHIP_ERROR_CODE.STUDIO_RENTAL_SPLIT_NOT_AVAILABLE;
}

export function rentalErrorText(error: unknown, t: Translate, fallback: 'generic' | 'quote' = 'generic'): string {
  return t(`studioRental:errors.${ERROR_KEYS[errorCode(error)] ?? fallback}`);
}
