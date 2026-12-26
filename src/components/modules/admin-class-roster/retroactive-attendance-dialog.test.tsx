import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RetroactiveAttendanceDialog } from './retroactive-attendance-dialog';

import { DANSSHIP_ERROR_CODE, DansshipAPI, DansshipAPIError } from '@core/api';
import '@core/i18n';

const cancellation = {
  cancelled_at: '2026-12-05T13:12:00Z',
  by_system: true,
  note: 'Cancelada automáticamente: sin inscritos',
};

describe('RetroactiveAttendanceDialog', () => {
  afterEach(cleanup);

  it('warns that the cancelled class will be reactivated and its cuenta does not include it', () => {
    render(
      <RetroactiveAttendanceDialog
        classId='class-1'
        open
        onOpenChange={() => undefined}
        instructorPaymentDocumentIssued
        instructorPaymentDocumentExcludesClass
        rosterIsEmpty
        cancellation={cancellation}
        onRegistered={() => undefined}
      />,
    );

    expect(screen.getByText('Esta clase está cancelada')).toBeInTheDocument();
    expect(
      screen.getByText(
        'La canceló el sistema el 5 dic 2026, 8:12 a. m. Nota: «Cancelada automáticamente: sin inscritos».',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('La cuenta de cobro de este corte ya se emitió')).toBeInTheDocument();
  });

  it('shows no cancelled warning for a live class', () => {
    render(
      <RetroactiveAttendanceDialog
        classId='class-1'
        open
        onOpenChange={() => undefined}
        instructorPaymentDocumentIssued={false}
        rosterIsEmpty={false}
        onRegistered={() => undefined}
      />,
    );

    expect(screen.queryByText('Esta clase está cancelada')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('registers in a full class only after a second confirmation', async () => {
    vi.spyOn(DansshipAPI.bookingsAdmin, 'searchUsers').mockResolvedValue({
      ok: true,
      data: [{ id: 'user-1', email: 'laura@example.com' }],
    } as never);
    const register = vi
      .spyOn(DansshipAPI.bookingsAdmin, 'adminBookClass')
      .mockResolvedValueOnce({
        ok: false,
        error: new DansshipAPIError(
          {
            error_code: DANSSHIP_ERROR_CODE.BOOKING_CLASS_FULL,
            details: { capacity: 10, enrolled_count: 11, seats_needed: 1 },
          } as never,
          409,
        ),
      } as never)
      .mockResolvedValueOnce({ ok: true, data: {} } as never);
    const onRegistered = vi.fn();

    render(
      <RetroactiveAttendanceDialog
        classId='class-1'
        open
        onOpenChange={() => undefined}
        instructorPaymentDocumentIssued={false}
        rosterIsEmpty={false}
        onRegistered={onRegistered}
      />,
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'laura' } });
    fireEvent.click(await screen.findByRole('button', { name: 'laura@example.com' }));
    fireEvent.click(screen.getByRole('button', { name: 'Registrar asistencia' }));

    expect(await screen.findByText('La clase está llena (11/10)')).toBeInTheDocument();
    expect(screen.getByText('Si continúas, quedará en 12/10.')).toBeInTheDocument();
    expect(onRegistered).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Registrar de todas formas' }));
    await waitFor(() => expect(onRegistered).toHaveBeenCalled());
    expect(register.mock.calls.map(([payload]) => payload.allow_over_capacity)).toEqual([false, true]);
    vi.restoreAllMocks();
  });
});
