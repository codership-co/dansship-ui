import { describe, expect, it } from 'vitest';

import { minorBookingToastKey, subscriptionStateToastKey } from './use-my-bookings';

import { DANSSHIP_ERROR_CODE } from '@core/api';

describe('minorBookingToastKey', () => {
  it('speaks of the companion only when one was sent', () => {
    expect(minorBookingToastKey(DANSSHIP_ERROR_CODE.ACTING_FOR_FORBIDDEN, true)).toBe('bookings:companionNotInFamily');
    expect(minorBookingToastKey(DANSSHIP_ERROR_CODE.MANAGED_AGE_RANGE, true)).toBe('bookings:companionMinorCannotBook');
  });

  it('speaks of the attendee when no companion was sent', () => {
    expect(minorBookingToastKey(DANSSHIP_ERROR_CODE.ACTING_FOR_FORBIDDEN, false)).toBe('bookings:attendeeNotInCare');
    expect(minorBookingToastKey(DANSSHIP_ERROR_CODE.MANAGED_ACCOUNT_INACTIVE, false)).toBe('bookings:minorCannotBook');
    expect(minorBookingToastKey(DANSSHIP_ERROR_CODE.MANAGED_NO_ACTIVE_GUARDIAN, false)).toBe(
      'bookings:minorCannotBook',
    );
  });
});

describe('subscriptionStateToastKey', () => {
  it('explains a booking refused because the only plan is frozen', () => {
    expect(subscriptionStateToastKey(DANSSHIP_ERROR_CODE.BOOKING_SUBSCRIPTION_FROZEN)).toBe(
      'errors:codes.BOOKING_SUBSCRIPTION_FROZEN',
    );
  });

  it('keeps the existing copy for the other plan states', () => {
    expect(subscriptionStateToastKey(DANSSHIP_ERROR_CODE.BOOKING_SUBSCRIPTION_NOT_STARTED)).toBe(
      'bookings:subscriptionNotStartedDesc',
    );
    expect(subscriptionStateToastKey(DANSSHIP_ERROR_CODE.BOOKING_SUBSCRIPTION_EXPIRED)).toBe(
      'bookings:subscriptionExpiredDesc',
    );
    expect(subscriptionStateToastKey(DANSSHIP_ERROR_CODE.BOOKING_SUBSCRIPTION_NOT_ELIGIBLE)).toBe(
      'bookings:subscriptionNotEligibleDesc',
    );
  });

  it('leaves other errors to the generic handling', () => {
    expect(subscriptionStateToastKey(DANSSHIP_ERROR_CODE.BOOKING_CLASS_FULL)).toBeNull();
    expect(subscriptionStateToastKey(undefined)).toBeNull();
  });
});
