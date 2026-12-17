import { DANSSHIP_ERROR_CODE } from '@core/api';

/** Reasons the API gives for not pausing a plan (`SubscriptionFreezePreview.block`). */
export type FreezeBlock =
  | 'not_active'
  | 'not_started'
  | 'no_ordinary_credits'
  | 'not_allowed'
  | 'limit_reached'
  | 'reactivated'
  | 'days'
  | 'bookings'
  | 'own_deadline_credits'
  | 'recovery_pending';

const BLOCK_BY_ERROR_CODE: Partial<Record<DANSSHIP_ERROR_CODE, FreezeBlock>> = {
  [DANSSHIP_ERROR_CODE.SUBSCRIPTION_FREEZE_NOT_ACTIVE]: 'not_active',
  [DANSSHIP_ERROR_CODE.SUBSCRIPTION_FREEZE_NOT_STARTED]: 'not_started',
  [DANSSHIP_ERROR_CODE.SUBSCRIPTION_FREEZE_NO_CREDITS]: 'no_ordinary_credits',
  [DANSSHIP_ERROR_CODE.SUBSCRIPTION_FREEZE_NOT_ALLOWED]: 'not_allowed',
  [DANSSHIP_ERROR_CODE.SUBSCRIPTION_FREEZE_LIMIT_REACHED]: 'limit_reached',
  [DANSSHIP_ERROR_CODE.SUBSCRIPTION_FREEZE_REACTIVATED]: 'reactivated',
  [DANSSHIP_ERROR_CODE.SUBSCRIPTION_FREEZE_DAYS]: 'days',
  [DANSSHIP_ERROR_CODE.SUBSCRIPTION_FREEZE_BOOKINGS]: 'bookings',
  [DANSSHIP_ERROR_CODE.SUBSCRIPTION_FREEZE_OWN_DEADLINE]: 'own_deadline_credits',
  [DANSSHIP_ERROR_CODE.SUBSCRIPTION_FREEZE_RECOVERY_PENDING]: 'recovery_pending',
};

/**
 * The block behind a rejected pause, so the dialog shows the same reason as the
 * preview. Something changed between the preview and the confirmation (a new
 * booking, for example). Null for any other error.
 */
export function freezeBlockFromErrorCode(code: string | null | undefined): FreezeBlock | null {
  if (!code) return null;

  return BLOCK_BY_ERROR_CODE[code as DANSSHIP_ERROR_CODE] ?? null;
}

/** The plan already came back (automatic return or another device): nothing left to do. */
export function isAlreadyResumed(code: string | null | undefined): boolean {
  return code === DANSSHIP_ERROR_CODE.SUBSCRIPTION_NOT_FROZEN;
}
