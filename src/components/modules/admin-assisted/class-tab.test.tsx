import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
    instructor: { full_name: 'Fabio Garzón' },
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
    expect(screen.getByText(/1\/10/)).toBeInTheDocument();
  });
});
