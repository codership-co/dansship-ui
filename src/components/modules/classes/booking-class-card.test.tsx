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

describe('BookingClassCard seat alert', () => {
  afterEach(() => {
    cleanup();
  });

  const full = { enrolled_count: 12, seat_alert_available: true };
  const renderFull = (
    overrides: Partial<PublishedClass> = {},
    props: Partial<React.ComponentProps<typeof BookingClassCard>> = {},
  ) =>
    render(
      <BookingClassCard
        bookingClass={{ ...bookingClass('Ana'), ...full, ...overrides } as PublishedClass}
        hasOverlap={() => false}
        onClick={vi.fn()}
        {...props}
      />,
    );
  const button = (name: RegExp | string) => screen.getByRole('button', { name }) as HTMLButtonElement;

  it('offers «Notificarme» on a full class and keeps the «Lleno» badge', () => {
    renderFull();

    expect(button('Notificarme').disabled).toBe(false);
    expect(screen.getByText('Lleno')).toBeTruthy();
  });

  it('shows that the alert is on', () => {
    renderFull({}, { hasSeatAlert: true });

    expect(button('Aviso activo ✓').disabled).toBe(false);
  });

  it('can be asked with another class at the same time', () => {
    renderFull({}, { hasOverlap: () => true });

    expect(button('Notificarme').disabled).toBe(false);
  });

  it.each([
    ['there is no time left', { seat_alert_available: false }],
    ['the person already booked it', { user_booking_status: 'active' as const }],
    ['the person teaches it', { instructor: { id: 'i', user_id: 'student-1' } as never }],
    ['the class is cancelled', { is_cancelled: true }],
  ])('does not offer it when %s', (_, overrides) => {
    renderFull(overrides as Partial<PublishedClass>);

    expect(screen.queryByText('Notificarme')).toBeNull();
  });

  it('tells the person who took the last seat that it is booked', () => {
    renderFull({ user_booking_status: 'active' });

    expect(button('Reservado ✓').disabled).toBe(true);
    expect(screen.getByRole('button', { name: /Pole Flow/ }).className).not.toContain('grayscale');
  });

  it('lets someone whose plan takes no seat book it', () => {
    renderFull({ user_can_book_when_full: true });

    expect(button('Reservar Clase').disabled).toBe(false);
    expect(screen.queryByText('Notificarme')).toBeNull();
    expect(screen.getByText('Lleno')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Pole Flow/ }).className).not.toContain('grayscale');
  });

  it('still blocks the instructor of the class', () => {
    renderFull({
      user_can_book_when_full: true,
      instructor: { id: 'i', user_id: 'student-1' } as never,
    });

    expect(screen.queryByRole('button', { name: 'Reservar Clase' })).toBeNull();
  });

  it('offers it to a guardian who already booked their own place', () => {
    renderFull({ user_booking_status: 'active' }, { canBookForOthers: true });

    expect(button('Notificarme').disabled).toBe(false);
  });
});
