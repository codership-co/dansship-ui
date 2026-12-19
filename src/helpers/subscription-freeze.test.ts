import { es } from 'date-fns/locale';
import { describe, expect, it } from 'vitest';

import { eligibilityFromApi, getClassBookingEligibility } from './booking-eligibility';
import {
  formatFreezeDay,
  formatFreezeLongDay,
  formatFreezeShortDay,
  freezeBlockFromErrorCode,
  freezeDaysBetween,
  frozenPlanExpectedExpiration,
  isAlreadyResumed,
  shiftFreezeDay,
} from './subscription-freeze';

import type { ActiveSubscription } from '@core/api';

describe('freezeBlockFromErrorCode', () => {
  it('maps each freeze rejection to the preview reason', () => {
    expect(freezeBlockFromErrorCode('SUBSCRIPTION_FREEZE_BOOKINGS')).toBe('bookings');
    expect(freezeBlockFromErrorCode('SUBSCRIPTION_FREEZE_NO_CREDITS')).toBe('no_ordinary_credits');
    expect(freezeBlockFromErrorCode('SUBSCRIPTION_FREEZE_OWN_DEADLINE')).toBe('own_deadline_credits');
    expect(freezeBlockFromErrorCode('SUBSCRIPTION_FREEZE_LIMIT_REACHED')).toBe('limit_reached');
    expect(freezeBlockFromErrorCode('SUBSCRIPTION_FREEZE_START_DATE')).toBe('start_date');
    expect(freezeBlockFromErrorCode('SUBSCRIPTION_FREEZE_ALREADY_SCHEDULED')).toBe('already_scheduled');
    expect(freezeBlockFromErrorCode('SUBSCRIPTION_FREEZE_NOT_SCHEDULED')).toBe('not_scheduled');
  });

  it('returns null for other errors', () => {
    expect(freezeBlockFromErrorCode('INTERNAL_SERVER_ERROR')).toBeNull();
    expect(freezeBlockFromErrorCode(null)).toBeNull();
  });

  it('treats a plan that is no longer paused as already resumed', () => {
    expect(isAlreadyResumed('SUBSCRIPTION_NOT_FROZEN')).toBe(true);
    expect(isAlreadyResumed('SUBSCRIPTION_FREEZE_DAYS')).toBe(false);
  });
});

function plan(overrides: Partial<ActiveSubscription>): ActiveSubscription {
  return {
    id: 'sub',
    plan_id: 'plan',
    status: 'active',
    plan_name_snapshot: 'Plan 12 clases',
    class_count_snapshot: 12,
    price_snapshot: 200000,
    expiration_policy_snapshot: 'from_purchase',
    remaining_classes: 7,
    start_date: '2026-12-01T05:00:00Z',
    expiration_date: '2026-12-31T04:59:59Z',
    original_price: 200000,
    final_price: 200000,
    ...overrides,
  };
}

describe('getClassBookingEligibility with a paused plan', () => {
  const classStart = '2026-12-15T23:00:00Z';

  it('blocks the booking when the only plan is paused, with its return time', () => {
    const frozen = plan({ status: 'frozen', frozen_until: '2026-12-22T15:00:00Z' });

    expect(getClassBookingEligibility([frozen], classStart)).toEqual({
      status: 'frozen',
      returnAt: '2026-12-22T15:00:00Z',
    });
  });

  it('books with another active plan while one is paused', () => {
    const frozen = plan({ id: 'frozen', status: 'frozen', frozen_until: '2026-12-22T15:00:00Z' });
    const active = plan({ id: 'active' });

    expect(getClassBookingEligibility([frozen, active], classStart)).toEqual({ status: 'ok' });
  });

  it('explains the block with the paused plan when the active one is used up', () => {
    const frozen = plan({ id: 'frozen', status: 'frozen', frozen_until: '2026-12-22T15:00:00Z' });
    const usedUp = plan({ id: 'used', remaining_classes: 0 });

    expect(getClassBookingEligibility([usedUp, frozen], classStart)).toEqual({
      status: 'frozen',
      returnAt: '2026-12-22T15:00:00Z',
    });
  });

  it('says there is no plan when nothing covers the class and nothing is paused', () => {
    const usedUp = plan({ remaining_classes: 0 });

    expect(getClassBookingEligibility([usedUp], classStart)).toEqual({ status: 'no_subscription' });
  });
});

describe('freeze days (Bogotá, no hours)', () => {
  it('reads an instant as its Bogotá day', () => {
    // 04:59 UTC on the 21st is still the 20th in Bogotá.
    expect(formatFreezeDay('2026-12-21T04:59:59Z', es)).toBe('20 de diciembre');
    expect(formatFreezeDay('2026-12-20', es)).toBe('20 de diciembre');
    expect(formatFreezeLongDay('2026-12-22', es)).toBe('martes 22 de diciembre');
    expect(formatFreezeShortDay('2026-12-22', es)).toBe('mar 22 dic');
  });

  it('counts and moves whole days', () => {
    expect(shiftFreezeDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftFreezeDay('2026-12-15', -1)).toBe('2026-12-14');
    expect(freezeDaysBetween('2026-12-12T15:00:00Z', '2026-12-22T05:00:00Z')).toBe(10);
  });

  it('expects a frozen plan to expire later by its frozen days', () => {
    expect(
      frozenPlanExpectedExpiration({
        expiration_date: '2026-12-21T04:59:59Z',
        frozen_started_at: '2026-12-12T15:00:00Z',
        frozen_until: '2026-12-22T05:00:00Z',
      }),
    ).toBe('2026-12-30');
    expect(frozenPlanExpectedExpiration({ expiration_date: '2026-12-21T04:59:59Z' })).toBeNull();
  });
});

describe('eligibilityFromApi', () => {
  it('maps every API status to the panel case', () => {
    expect(eligibilityFromApi({ status: 'bookable', date: null })).toEqual({ status: 'ok' });
    expect(eligibilityFromApi({ status: 'trial', date: null })).toEqual({ status: 'trial' });
    expect(eligibilityFromApi({ status: 'no_plan', date: null })).toEqual({ status: 'no_subscription' });
    expect(eligibilityFromApi({ status: 'not_covered', date: null })).toEqual({ status: 'not_covered' });
    expect(eligibilityFromApi({ status: 'no_classes', date: null })).toEqual({ status: 'no_classes' });
    expect(eligibilityFromApi({ status: 'not_started', date: 'd1' })).toEqual({
      status: 'not_started',
      startDate: 'd1',
    });
    expect(eligibilityFromApi({ status: 'expires_before', date: 'd2' })).toEqual({
      status: 'expires_before',
      expirationDate: 'd2',
    });
    expect(eligibilityFromApi({ status: 'frozen', date: 'd3' })).toEqual({ status: 'frozen', returnAt: 'd3' });
    expect(eligibilityFromApi({ status: 'freeze_scheduled', date: 'd4' })).toEqual({
      status: 'freeze_scheduled',
      returnAt: 'd4',
    });
  });

  it('falls back to «no plan» when a dated case comes without its date', () => {
    expect(eligibilityFromApi({ status: 'not_started', date: null })).toEqual({ status: 'no_subscription' });
  });
});
