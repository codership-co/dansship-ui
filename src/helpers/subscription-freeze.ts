import { addDays, differenceInCalendarDays, format, parseISO, type Locale } from 'date-fns';

import { toColombiaDateKey } from './date';

import { DANSSHIP_ERROR_CODE } from '@core/api';

/** Reasons the API gives for not freezing a plan (`SubscriptionFreezePreview.block`). */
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
  | 'recovery_pending'
  | 'start_date'
  | 'already_scheduled'
  | 'not_scheduled';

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
  [DANSSHIP_ERROR_CODE.SUBSCRIPTION_FREEZE_START_DATE]: 'start_date',
  [DANSSHIP_ERROR_CODE.SUBSCRIPTION_FREEZE_ALREADY_SCHEDULED]: 'already_scheduled',
  [DANSSHIP_ERROR_CODE.SUBSCRIPTION_FREEZE_NOT_SCHEDULED]: 'not_scheduled',
};

/**
 * The block behind a rejected freeze, so the dialog shows the same reason as the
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

/**
 * Freeze dates are Bogotá days without hours (ADR-004 addendum 2026-12-18).
 * `day` is a `YYYY-MM-DD` key, or an instant read as its Bogotá day.
 */
function asDay(day: string): Date {
  const key = /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : toColombiaDateKey(day);

  return parseISO(`${key}T12:00:00`);
}

/** «20 de diciembre». */
export function formatFreezeDay(day: string, locale: Locale): string {
  const date = asDay(day);

  return `${format(date, 'd', { locale })} de ${format(date, 'MMMM', { locale })}`;
}

/** «domingo 20 de diciembre». */
export function formatFreezeLongDay(day: string, locale: Locale): string {
  return `${format(asDay(day), 'EEEE', { locale })} ${formatFreezeDay(day, locale)}`;
}

/** «dom 20 dic». */
export function formatFreezeShortDay(day: string, locale: Locale): string {
  return format(asDay(day), 'EEE d MMM', { locale }).replace(/\./g, '');
}

/** «22 dic». */
export function formatFreezeShortDate(day: string, locale: Locale): string {
  return format(asDay(day), 'd MMM', { locale }).replace(/\./g, '');
}

/** «dic 20, 2026», the plan card's date format. */
export function formatFreezeCardDay(day: string, locale: Locale): string {
  return format(asDay(day), 'MMM d, yyyy', { locale });
}

/** The Bogotá day `days` after `day` (`YYYY-MM-DD`). */
export function shiftFreezeDay(day: string, days: number): string {
  return format(addDays(asDay(day), days), 'yyyy-MM-dd');
}

/** Bogotá days from `from` to `to` (both days or instants). */
export function freezeDaysBetween(from: string, to: string): number {
  return differenceInCalendarDays(asDay(to), asDay(from));
}

/**
 * The day a frozen plan will expire if it returns on its date: the API adds the
 * frozen days on return (ADR-004), so the card shows the expected day.
 */
export function frozenPlanExpectedExpiration(subscription: {
  expiration_date: string;
  frozen_started_at?: string | null;
  frozen_until?: string | null;
}): string | null {
  if (!subscription.frozen_started_at || !subscription.frozen_until) return null;

  const days = freezeDaysBetween(subscription.frozen_started_at, subscription.frozen_until);

  return shiftFreezeDay(toColombiaDateKey(subscription.expiration_date), Math.max(days, 0));
}
