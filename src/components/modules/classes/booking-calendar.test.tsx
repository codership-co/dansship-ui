import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BookingCalendar } from './booking-calendar';

import { DansshipAPI, type PublishedClass } from '@core/api';
import '@core/i18n';
import { getMonday } from '@helpers';

const modal = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));

const holdCampaigns = vi.hoisted(() => vi.fn());

vi.mock('@contexts', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { id: 'me' } }),
  useHoldCampaigns: holdCampaigns,
}));
vi.mock('./booking-modal', () => ({
  BookingModal: (props: Record<string, unknown>) => {
    modal.props = props;

    return null;
  },
}));

const start = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
const week = getMonday(start);
const fullClass = {
  id: 'class-1',
  start_time: start.toISOString(),
  end_time: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
  capacity: 12,
  enrolled_count: 12,
  seat_alert_available: true,
  class_definition: { name: 'Pole Flow' },
  room: null,
  instructor: null,
} as unknown as PublishedClass;

const initialClasses = [fullClass];
const selectedClass = () => modal.props?.selectedClass as PublishedClass;
const reportOutdated = () => act(async () => (modal.props?.onClassOutdated as () => Promise<void>)());

describe('BookingCalendar seat alerts', () => {
  beforeEach(() => {
    modal.props = null;
    vi.spyOn(DansshipAPI.bookings, 'getSeatAlerts').mockResolvedValue({
      ok: true,
      data: [{ scheduled_class_id: 'class-1', attendee_user_id: 'me', activated_at: '2026-12-17T20:00:00Z' }],
    } as never);
    render(<BookingCalendar week={week} myBookings={[]} initialClasses={initialClasses} reopenClassId='class-1' />);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('marks the card of a class with an active alert', async () => {
    expect(await screen.findByRole('button', { name: 'Aviso activo ✓' })).toBeTruthy();
  });

  it('holds the surveys only while the class panel is open', () => {
    expect(holdCampaigns).toHaveBeenLastCalledWith(true);

    act(() => (modal.props?.onClose as () => void)());

    expect(holdCampaigns).toHaveBeenLastCalledWith(false);
  });

  it('updates the open class when it changed', async () => {
    vi.spyOn(DansshipAPI.schedules, 'getPublishedClassesByRange').mockResolvedValue({
      ok: true,
      data: [{ ...fullClass, enrolled_count: 11, seat_alert_available: false }],
    } as never);

    await reportOutdated();

    expect(selectedClass().enrolled_count).toBe(11);
    expect(screen.getByText('11 / 12')).toBeTruthy();
  });

  it('keeps the calendar when the reload fails', async () => {
    vi.spyOn(DansshipAPI.schedules, 'getPublishedClassesByRange').mockResolvedValue({ ok: false } as never);

    await reportOutdated();

    expect(selectedClass().enrolled_count).toBe(12);
    expect(screen.getByText('Pole Flow')).toBeTruthy();
  });
});
