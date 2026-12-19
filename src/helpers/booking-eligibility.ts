import { toColombiaDateKey } from './date';

import type { ActiveSubscription, ClassBookingEligibilityResponse } from '@core/api';

/** Minutes after class start during which walk-in booking is still allowed (mirrors API BOOKING_LATE_JOIN_MINUTES). */
export const LATE_JOIN_MINUTES = 15;

export type ClassBookingEligibility =
  | { status: 'ok'; bookableWhenFull?: boolean }
  | { status: 'trial' }
  | { status: 'not_started'; startDate: string }
  | { status: 'expired'; expirationDate: string }
  | { status: 'frozen'; returnAt: string | null }
  | { status: 'freeze_scheduled'; returnAt: string | null }
  | { status: 'expires_before'; expirationDate: string }
  | { status: 'no_classes' }
  | { status: 'not_covered' }
  | { status: 'no_subscription' };

/**
 * The booking panel's case from the API's answer for one class (ADR-004
 * addendum 2026-12-18): the API owns the rule, the panel only shows it.
 */
export function eligibilityFromApi(response: ClassBookingEligibilityResponse): ClassBookingEligibility {
  const date = response.date ?? null;

  switch (response.status) {
    case 'bookable':
      return response.takes_seat === false ? { status: 'ok', bookableWhenFull: true } : { status: 'ok' };
    case 'trial':
      return { status: 'trial' };
    case 'not_started':
      return date ? { status: 'not_started', startDate: date } : { status: 'no_subscription' };
    case 'expires_before':
      return date ? { status: 'expires_before', expirationDate: date } : { status: 'no_subscription' };
    case 'no_classes':
      return { status: 'no_classes' };
    case 'not_covered':
      return { status: 'not_covered' };
    case 'frozen':
      return { status: 'frozen', returnAt: date };
    case 'freeze_scheduled':
      return { status: 'freeze_scheduled', returnAt: date };
    default:
      return { status: 'no_subscription' };
  }
}

function hasCreditsForClass(subscription: ActiveSubscription, classStart: Date): boolean {
  if (subscription.remaining_classes === null || subscription.remaining_classes > 0) {
    return true;
  }

  const bonusRemaining = subscription.bonus_classes_remaining ?? 0;

  if (bonusRemaining <= 0) {
    return false;
  }

  if (!subscription.bonus_expires_at) {
    return true;
  }

  return new Date(subscription.bonus_expires_at) >= classStart;
}

function coversClassDay(subscription: ActiveSubscription, classStart: Date): boolean {
  const classDay = toColombiaDateKey(classStart);
  const startDay = toColombiaDateKey(subscription.start_date);
  const expirationDay = toColombiaDateKey(subscription.expiration_date);

  return startDay <= classDay && expirationDay >= classDay;
}

/**
 * True when the late-join booking window has closed (start + LATE_JOIN_MINUTES).
 */
export function isPastBookingDeadline(classStart: Date | string, now: Date = new Date()): boolean {
  const start = typeof classStart === 'string' ? new Date(classStart) : classStart;
  const deadline = new Date(start.getTime() + LATE_JOIN_MINUTES * 60_000);

  return deadline.getTime() <= now.getTime();
}

/**
 * Local fallback for the modal gate when the API's per-class answer is not
 * available (a visitor without a session, or the request failed).
 * Mirrors backend booking resolution:
 * trial wins on the first booking; otherwise a paid plan can cover a class
 * when the class falls on/after start_date and on/before expiration_date —
 * even if the booking happens before the plan calendar start.
 * Coverage uses America/Bogota calendar days, not clock time.
 */
export function getClassBookingEligibility(
  subscriptions: Array<ActiveSubscription>,
  classStart: Date | string,
  trialEligible = false,
): ClassBookingEligibility {
  if (trialEligible) {
    return { status: 'trial' };
  }

  const start = typeof classStart === 'string' ? new Date(classStart) : classStart;
  const classDay = toColombiaDateKey(start);
  const active = subscriptions.filter(subscription => subscription.status === 'active');

  const covering = active.filter(subscription => {
    if (!hasCreditsForClass(subscription, start)) {
      return false;
    }

    return coversClassDay(subscription, start);
  });

  if (covering.length > 0) {
    return { status: 'ok' };
  }

  const notStarted = active
    .filter(subscription => {
      if (!hasCreditsForClass(subscription, start)) {
        return false;
      }

      return toColombiaDateKey(subscription.start_date) > classDay;
    })
    .sort((a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime());

  if (notStarted[0]) {
    return { status: 'not_started', startDate: notStarted[0].start_date };
  }

  const expired = active
    .filter(subscription => {
      if (!hasCreditsForClass(subscription, start)) {
        return false;
      }

      return (
        toColombiaDateKey(subscription.start_date) <= classDay &&
        toColombiaDateKey(subscription.expiration_date) < classDay
      );
    })
    .sort((a, b) => new Date(b.expiration_date).getTime() - new Date(a.expiration_date).getTime());

  if (expired[0]) {
    return { status: 'expired', expirationDate: expired[0].expiration_date };
  }

  // A paused plan explains the block even when another plan is used up (ADR-004).
  const frozen = subscriptions
    .filter(subscription => subscription.status === 'frozen')
    .sort((a, b) => new Date(a.frozen_until ?? 0).getTime() - new Date(b.frozen_until ?? 0).getTime());

  if (frozen[0]) {
    return { status: 'frozen', returnAt: frozen[0].frozen_until ?? null };
  }

  return { status: 'no_subscription' };
}

/**
 * True when a paid plan in the subscription list covers this class.
 * Trial is a separate flag, not a row in that list, so this ignores it.
 */
export function hasPaidPlanCoveringClass(subscriptions: Array<ActiveSubscription>, classStart: Date | string): boolean {
  return getClassBookingEligibility(subscriptions, classStart, false).status === 'ok';
}

export function canBookClassAt(
  subscriptions: Array<ActiveSubscription>,
  classStart: Date | string,
  trialEligible = false,
): boolean {
  const eligibility = getClassBookingEligibility(subscriptions, classStart, trialEligible);

  return eligibility.status === 'ok' || eligibility.status === 'trial';
}
