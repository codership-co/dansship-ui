import { describe, expect, it } from 'vitest';

import { getClassBookingEligibility } from './booking-eligibility';
import { freezeBlockFromErrorCode, isAlreadyResumed } from './subscription-freeze';

import type { ActiveSubscription } from '@core/api';

describe('freezeBlockFromErrorCode', () => {
  it('maps each freeze rejection to the preview reason', () => {
    expect(freezeBlockFromErrorCode('SUBSCRIPTION_FREEZE_BOOKINGS')).toBe('bookings');
    expect(freezeBlockFromErrorCode('SUBSCRIPTION_FREEZE_NO_CREDITS')).toBe('no_ordinary_credits');
    expect(freezeBlockFromErrorCode('SUBSCRIPTION_FREEZE_OWN_DEADLINE')).toBe('own_deadline_credits');
    expect(freezeBlockFromErrorCode('SUBSCRIPTION_FREEZE_LIMIT_REACHED')).toBe('limit_reached');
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
