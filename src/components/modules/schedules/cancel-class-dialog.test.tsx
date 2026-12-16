import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type CancelClassChoice, CancelClassDialog } from './cancel-class-dialog';

import '@core/i18n';

function renderDialog(props: { isPastClass?: boolean; onConfirm?: (choice: CancelClassChoice) => void } = {}) {
  const onConfirm = props.onConfirm ?? vi.fn();

  render(<CancelClassDialog open onOpenChange={vi.fn()} onConfirm={onConfirm} isPastClass={props.isPastClass} />);

  return { onConfirm };
}

function confirmButton() {
  return screen.getByRole('button', { name: 'Cancelar Clase' });
}

describe('CancelClassDialog', () => {
  afterEach(cleanup);

  it('lets an upcoming class be cancelled without a note', () => {
    const { onConfirm } = renderDialog();

    expect(screen.queryByText(/Esta clase ya ocurrió/)).not.toBeInTheDocument();
    expect(screen.queryByText('Devolver la clase a las inscritas')).not.toBeInTheDocument();
    fireEvent.click(confirmButton());

    expect(onConfirm).toHaveBeenCalledWith({ cancellationNote: null, returnClassCredits: true });
  });

  it('warns and requires a note for a class that already happened', () => {
    const { onConfirm } = renderDialog({ isPastClass: true });

    expect(screen.getByText(/no contará para el pago del instructor/)).toBeInTheDocument();
    expect(confirmButton()).toBeDisabled();

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '   ' } });
    expect(confirmButton()).toBeDisabled();

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '  Instructor llegó tarde  ' } });
    expect(confirmButton()).toBeEnabled();

    fireEvent.click(confirmButton());
    expect(onConfirm).toHaveBeenCalledWith({ cancellationNote: 'Instructor llegó tarde', returnClassCredits: true });
  });

  it('lets the admin cancel a past class without giving the class back', () => {
    const { onConfirm } = renderDialog({ isPastClass: true });

    expect(screen.getByText(/se devolverá la clase al plan/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Devolver la clase a las inscritas'));

    expect(screen.getByText(/No se les devolverá la clase a las inscritas ni se les avisará/)).toBeInTheDocument();
    expect(screen.queryByText(/se devolverá la clase al plan/)).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Acordaron no tomar la clase' } });
    fireEvent.click(confirmButton());

    expect(onConfirm).toHaveBeenCalledWith({
      cancellationNote: 'Acordaron no tomar la clase',
      returnClassCredits: false,
    });
  });
});
