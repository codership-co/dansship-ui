import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { fullClassSeats, OverCapacityBadge } from './over-capacity';

import { DANSSHIP_ERROR_CODE, DansshipAPIError } from '@core/api';
import '@core/i18n';

const seats = { capacity: 10, enrolled_count: 10, seats_needed: 1 };
const apiError = (error_code: DANSSHIP_ERROR_CODE, details: object | null) =>
  new DansshipAPIError({ error_code, details } as never, 409);

describe('fullClassSeats', () => {
  it('reads the seats of a full class only', () => {
    expect(fullClassSeats(apiError(DANSSHIP_ERROR_CODE.BOOKING_CLASS_FULL, seats))).toEqual(seats);
    expect(fullClassSeats(apiError(DANSSHIP_ERROR_CODE.BOOKING_TIME_OVERLAP, seats))).toBeNull();
    expect(fullClassSeats(apiError(DANSSHIP_ERROR_CODE.BOOKING_CLASS_FULL, null))).toBeNull();
    expect(fullClassSeats(new Error('network'))).toBeNull();
  });
});

describe('OverCapacityBadge', () => {
  afterEach(cleanup);

  it('shows only when there are more people than seats', () => {
    const { rerender } = render(<OverCapacityBadge enrolled={10} capacity={10} />);
    expect(screen.queryByText('Sobrecupo')).not.toBeInTheDocument();

    rerender(<OverCapacityBadge enrolled={11} capacity={10} />);
    expect(screen.getByText('Sobrecupo')).toBeInTheDocument();
  });
});
