import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BookingConfirmDialog } from './booking-confirm-dialog';

import {
  type ClassRosterResponse,
  DANSSHIP_ERROR_CODE,
  DansshipAPI,
  DansshipAPIError,
  type PersonSearchResult,
  type PublishedClass,
} from '@core/api';
import '@core/i18n';

vi.mock('@contexts', () => ({ useOrPermissions: () => false }));

const person = { id: 'person-1', full_name: 'Laura Beltrán' } as PersonSearchResult;
const scheduledClass = {
  id: 'class-1',
  start_time: '2026-12-05T16:00:00Z',
  end_time: '2026-12-05T17:00:00Z',
  is_cancelled: true,
  class_definition: { name: 'Jazz' },
} as PublishedClass;

const roster = (extra: Partial<ClassRosterResponse> = {}) =>
  ({
    ok: true,
    data: {
      class_id: 'class-1',
      enrolled: [],
      capacity: 10,
      cancellation: {
        cancelled_at: '2026-12-05T13:12:00Z',
        by_system: false,
        cancelled_by_name: 'Andrea Gómez',
        note: 'Quorum',
      },
      instructor_payment_document_issued: true,
      instructor_payment_document_excludes_class: true,
      ...extra,
    },
  }) as never;

const renderDialog = (isHeld = true) =>
  render(
    <BookingConfirmDialog
      person={person}
      scheduledClass={scheduledClass}
      isHeld={isHeld}
      onOpenChange={() => undefined}
      onDone={() => undefined}
    />,
  );

describe('BookingConfirmDialog in a held class', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows the same cancelled-class and issued-cuenta warnings as the roster', async () => {
    vi.spyOn(DansshipAPI.bookingsAdmin, 'getAdminClassRoster').mockResolvedValue(roster());

    renderDialog();

    expect(await screen.findByText('Esta clase está cancelada')).toBeInTheDocument();
    expect(
      screen.getByText('La canceló Andrea Gómez (admin) el 5 dic 2026, 8:12 a. m. Nota: «Quorum».'),
    ).toBeInTheDocument();
    expect(screen.getByText('La cuenta de cobro de este corte ya se emitió')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Registrar asistencia' })).toBeEnabled();
  });

  it('keeps confirm disabled until the warnings have loaded', async () => {
    let resolve: (value: never) => void = () => undefined;
    vi.spyOn(DansshipAPI.bookingsAdmin, 'getAdminClassRoster').mockReturnValue(
      new Promise<never>(done => {
        resolve = done;
      }),
    );

    renderDialog();

    expect(screen.getByRole('button', { name: 'Registrar asistencia' })).toBeDisabled();
    resolve(roster({ cancellation: null, instructor_payment_document_issued: false }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Registrar asistencia' })).toBeEnabled());
    expect(screen.queryByText('Esta clase está cancelada')).not.toBeInTheDocument();
  });

  it('does not load the roster for a future booking', () => {
    const spy = vi.spyOn(DansshipAPI.bookingsAdmin, 'getAdminClassRoster');

    renderDialog(false);

    expect(spy).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Reservar' })).toBeEnabled();
  });
});

const classFull = (details: object | null) =>
  ({
    ok: false,
    error: new DansshipAPIError({ error_code: DANSSHIP_ERROR_CODE.BOOKING_CLASS_FULL, details } as never, 409),
  }) as never;

describe('BookingConfirmDialog in a full class', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('says how full it ends and books only after a second confirmation', async () => {
    const book = vi
      .spyOn(DansshipAPI.assistedAdmin, 'book')
      .mockResolvedValueOnce(classFull({ capacity: 10, enrolled_count: 10, seats_needed: 1 }))
      .mockResolvedValueOnce({ ok: true, data: { booking_id: 'booking-1' } } as never);

    renderDialog(false);
    fireEvent.click(screen.getByRole('button', { name: 'Reservar' }));

    expect(await screen.findByText('La clase está llena (10/10)')).toBeInTheDocument();
    expect(screen.getByText('Si continúas, quedará en 11/10.')).toBeInTheDocument();
    expect(book.mock.calls[0][0].allow_over_capacity).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Reservar de todas formas' }));
    await waitFor(() => expect(book).toHaveBeenCalledTimes(2));
    expect(book.mock.calls[1][0].allow_over_capacity).toBe(true);
  });

  it('asks once for a 2x1 pair with a single seat left', async () => {
    vi.spyOn(DansshipAPI.assistedAdmin, 'book').mockResolvedValue(
      classFull({ capacity: 10, enrolled_count: 9, seats_needed: 2 }),
    );

    renderDialog(false);
    fireEvent.click(screen.getByRole('button', { name: 'Reservar' }));

    expect(await screen.findByText('La clase no tiene cupos suficientes (9/10)')).toBeInTheDocument();
    expect(screen.getByText('Si continúas, quedará en 11/10.')).toBeInTheDocument();
  });
});
