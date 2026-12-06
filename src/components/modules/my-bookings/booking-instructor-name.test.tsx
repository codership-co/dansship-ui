import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HistoryBookingCard } from './history-booking-card';
import { NextClassHero } from './next-class-hero';
import { UpcomingBookingCard } from './upcoming-booking-card';

import '@core/i18n';

import type { MyBooking } from '@core/api';

vi.mock('@contexts', () => ({
  useAuth: () => ({ user: { id: 'student-1' } }),
}));

const start = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

const booking = {
  id: 'booking-1',
  status: 'active',
  is_cancellable: true,
  scheduled_class: {
    id: 'class-1',
    start_time: start.toISOString(),
    end_time: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
    class_definition: { name: 'Pole Flow', duration_minutes: 60 },
    room: { name: 'Sala 1' },
    instructor: {
      id: 'instructor-1',
      full_name: 'Ana María López',
      public_name: 'Ana',
    },
  },
} as MyBooking;

describe('Mis reservas instructor name', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows the public name on the next class and the upcoming list', () => {
    render(
      <>
        <NextClassHero booking={booking} onCancel={vi.fn()} />
        <UpcomingBookingCard booking={booking} onCancel={vi.fn()} />
      </>,
    );

    expect(screen.getAllByText('Ana').length).toBeGreaterThan(0);
    expect(screen.queryByText('Ana María López')).toBeNull();
  });

  it('shows the public name in history', () => {
    render(
      <MemoryRouter>
        <HistoryBookingCard booking={booking} alreadyRated={false} onRate={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Ana')).toBeTruthy();
    expect(screen.queryByText('Ana María López')).toBeNull();
  });
});
