import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BookingClassCard } from './booking-class-card';

import '@core/i18n';

import type { PublishedClass } from '@core/api';

vi.mock('@contexts', () => ({
  useAuth: () => ({ user: { id: 'student-1' } }),
}));

const start = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

const bookingClass = (publicName: string) =>
  ({
    id: 'class-1',
    start_time: start.toISOString(),
    end_time: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
    capacity: 12,
    enrolled_count: 2,
    class_definition: { name: 'Pole Flow' },
    room: { name: 'Sala 1' },
    instructor: {
      id: 'instructor-1',
      user_id: 'user-1',
      email: 'ana@example.com',
      full_name: 'Ana María López',
      public_name: publicName,
    },
  }) as PublishedClass;

const renderCard = (publicName: string) =>
  render(<BookingClassCard bookingClass={bookingClass(publicName)} hasOverlap={() => false} onClick={vi.fn()} />);

describe('BookingClassCard instructor name', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows the public name from the API', () => {
    renderCard('Ana');

    expect(screen.getByText('Ana')).toBeTruthy();
    expect(screen.queryByText('Ana María López')).toBeNull();
  });

  it('does not fall back to the legal name when the public name is empty', () => {
    renderCard('');

    expect(screen.getByText('Instructor por confirmar')).toBeTruthy();
    expect(screen.queryByText('Ana María López')).toBeNull();
  });
});
