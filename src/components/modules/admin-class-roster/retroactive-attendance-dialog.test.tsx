import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RetroactiveAttendanceDialog } from './retroactive-attendance-dialog';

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
});
