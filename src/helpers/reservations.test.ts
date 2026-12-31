import { describe, expect, it } from 'vitest';

import { isUpcomingRental, rentalReservation } from './reservations';

import type { RentalBooking } from '@core/api';

const NOW = new Date('2026-10-10T12:00:00Z').getTime();
const past = { start_time: '2026-10-07T15:00:00Z', end_time: '2026-10-07T17:00:00Z', price: '70000' };
const next = { start_time: '2026-10-14T15:00:00Z', end_time: '2026-10-14T17:00:00Z', price: '70000' };
const later = { start_time: '2026-10-21T15:00:00Z', end_time: '2026-10-21T17:00:00Z', price: '70000' };

function rental(overrides: Partial<RentalBooking>): RentalBooking {
  return {
    id: 'r1',
    status: 'confirmed',
    space: { kind: 'room', name: 'Bloom', room_id: 'b', space_group_id: null, items: [] },
    dates: [past, next, later],
    created_at: '2026-10-01T00:00:00Z',
    ...overrides,
  } as RentalBooking;
}

describe('rental reservations', () => {
  it('shows the next date of a rental with several dates', () => {
    expect(rentalReservation(rental({ dates: [later, past, next] }), NOW)).toMatchObject({
      startsAt: next.start_time,
      date: next,
    });
  });

  it('shows the first date once they all went by', () => {
    expect(rentalReservation(rental({ dates: [past] }), NOW).startsAt).toBe(past.start_time);
  });

  it('is upcoming while one date is left and it was not cancelled', () => {
    expect(isUpcomingRental(rental({}), NOW)).toBe(true);
    expect(isUpcomingRental(rental({ dates: [past] }), NOW)).toBe(false);
    expect(isUpcomingRental(rental({ status: 'cancelled' }), NOW)).toBe(false);
  });
});
