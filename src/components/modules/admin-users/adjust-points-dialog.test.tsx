import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AdjustPointsDialog } from './adjust-points-dialog';

import { DansshipAPI } from '@core/api';
import '@core/i18n';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('AdjustPointsDialog', () => {
  const setup = (onSaved = vi.fn()) => {
    render(<AdjustPointsDialog open userId='u1' balance={50} onClose={vi.fn()} onSaved={onSaved} />);

    return onSaved;
  };
  const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const save = () => screen.getByRole('button', { name: 'Guardar ajuste' });

  it('needs an amount and a reason, and says the new balance', () => {
    setup();

    expect(save()).toBeDisabled();
    fill('Cuántos puntos', '10');
    expect(screen.getByText('Quedará con 60 puntos.')).toBeInTheDocument();
    expect(save()).toBeDisabled();
    fill('Motivo', 'Faltó una asistencia');
    expect(save()).toBeEnabled();
  });

  it('retries a lost answer with the same id', async () => {
    const adjust = vi
      .spyOn(DansshipAPI.rewardsAdmin, 'adjustUserPoints')
      .mockResolvedValueOnce({ ok: false, status: 0, data: null, error: {} } as never)
      .mockResolvedValue({ ok: true, data: {}, error: null } as never);
    const onSaved = setup();
    fill('Cuántos puntos', '10');
    fill('Motivo', 'Faltó una asistencia');

    fireEvent.click(save());
    await waitFor(() => expect(adjust).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(save()).toBeEnabled());
    fireEvent.click(save());

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const [first, second] = adjust.mock.calls.map(([, payload]) => payload);
    expect(second).toEqual(first);
    expect(first).toMatchObject({ points: 10, reason: 'Faltó una asistencia' });
  });
});
