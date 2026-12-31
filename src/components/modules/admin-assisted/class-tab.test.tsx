import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ClassPanel } from './class-tab';

import { DansshipAPI, type PersonSearchResult, type PublishedClass } from '@core/api';
import '@core/i18n';

vi.mock('@contexts', () => ({ useOrPermissions: () => false }));

const person = { id: 'person-1', full_name: 'Laura Beltrán' } as PersonSearchResult;

const published = (extra: Partial<PublishedClass> = {}) =>
  ({
    id: 'class-1',
    start_time: '2026-12-10T16:00:00Z',
    end_time: '2026-12-10T17:00:00Z',
    enrolled_count: 0,
    capacity: 10,
    is_cancelled: true,
    two_for_one_eligible: false,
    class_definition: { name: 'Jazz' },
    instructor: { public_name: 'Fabio Garzón' },
    ...extra,
  }) as PublishedClass;

const ok = (data: unknown) => ({ ok: true, data }) as never;

describe('ClassPanel', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T20:00:00Z'));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('reloads the day classes after an action, so a reactivated class drops its cancelled mark', async () => {
    const classes = vi
      .spyOn(DansshipAPI.schedules, 'getPublishedClassesByRange')
      .mockResolvedValueOnce(ok([published()]))
      .mockResolvedValue(ok([published({ is_cancelled: false, enrolled_count: 1 })]));
    vi.spyOn(DansshipAPI.assistedAdmin, 'listBookingsForDay').mockResolvedValue(ok([]));
    vi.spyOn(DansshipAPI.bookingsAdmin, 'getAdminClassRoster').mockResolvedValue(
      ok({ class_id: 'class-1', enrolled: [], capacity: 10, cancellation: null }),
    );
    vi.spyOn(DansshipAPI.assistedAdmin, 'book').mockResolvedValue(ok({ booking_id: 'booking-1' }));

    render(<ClassPanel person={person} />);

    expect(await screen.findByText('Clase cancelada')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Registrar asistencia' }));
    const confirm = await screen.findAllByRole('button', { name: 'Registrar asistencia' });
    await waitFor(() => expect(confirm.at(-1)).toBeEnabled());
    fireEvent.click(confirm.at(-1) as HTMLElement);

    await waitFor(() => expect(screen.queryByText('Clase cancelada')).not.toBeInTheDocument());
    expect(classes).toHaveBeenCalledTimes(2);
    // Also the classes of archived weeks (ADR-024, addendum 2026-12-30).
    expect(classes).toHaveBeenLastCalledWith(expect.any(String), expect.any(String), undefined, true);
    expect(screen.getByText(/1\/10/)).toBeInTheDocument();
  });

  const booking = {
    id: 'booking-1',
    scheduled_class_id: 'class-1',
    class_name: 'Jazz',
    start_time: '2026-12-10T16:00:00Z',
    end_time: '2026-12-10T17:00:00Z',
    origin: 'plan',
    status: 'active',
  };

  it('offers nothing on a class until the bookings of the person are known', async () => {
    let resolveBookings: (value: never) => void = () => undefined;

    vi.spyOn(DansshipAPI.schedules, 'getPublishedClassesByRange').mockResolvedValue(
      ok([published({ is_cancelled: false })]),
    );
    vi.spyOn(DansshipAPI.assistedAdmin, 'listBookingsForDay').mockReturnValue(
      new Promise(resolve => {
        resolveBookings = resolve;
      }),
    );

    render(<ClassPanel person={person} />);
    await act(async () => undefined);

    expect(screen.getByText('Cargando…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar asistencia' })).not.toBeInTheDocument();

    await act(async () => resolveBookings(ok([booking])));

    expect(screen.getByRole('button', { name: 'Marcar asistencia' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Registrar asistencia' })).not.toBeInTheDocument();
  });

  it('says so when the bookings fail to load, and retries', async () => {
    vi.spyOn(DansshipAPI.schedules, 'getPublishedClassesByRange').mockResolvedValue(
      ok([published({ is_cancelled: false })]),
    );
    vi.spyOn(DansshipAPI.assistedAdmin, 'listBookingsForDay')
      .mockResolvedValueOnce({ ok: false, error: new Error('down') } as never)
      .mockResolvedValue(ok([booking]));

    render(<ClassPanel person={person} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar');
    expect(screen.queryByRole('button', { name: 'Registrar asistencia' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('button', { name: 'Marcar asistencia' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
