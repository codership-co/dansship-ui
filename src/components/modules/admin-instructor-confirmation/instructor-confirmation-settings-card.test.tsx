import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { InstructorConfirmationSettingsCard } from './instructor-confirmation-settings-card';

import { DansshipAPI } from '@core/api';
import '@core/i18n';

vi.mock('@contexts', () => ({ useOrPermissions: () => true }));

const SETTINGS = {
  morning_lead_minutes: 600,
  afternoon_lead_minutes: 240,
  min_students: 1,
  wait_until_minutes: 120,
  updated_at: '2026-11-20T21:12:00Z',
};

describe('InstructorConfirmationSettingsCard', () => {
  beforeEach(() => {
    vi.spyOn(DansshipAPI.instructorConfirmationAdmin, 'getSettings').mockResolvedValue({
      ok: true,
      data: SETTINGS,
    } as never);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('saves only after a change, with every value of the general rule', async () => {
    const update = vi.spyOn(DansshipAPI.instructorConfirmationAdmin, 'updateSettings').mockResolvedValue({
      ok: true,
      data: { ...SETTINGS, min_students: 2 },
    } as never);
    render(<InstructorConfirmationSettingsCard />);

    const minimum = await screen.findByLabelText('Mínimo de inscritos para confirmar una clase');
    const save = screen.getByRole('button', { name: 'Guardar' });

    expect(minimum).toHaveValue(1);
    expect(save).toBeDisabled();

    fireEvent.change(minimum, { target: { value: '2' } });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);

    await waitFor(() => {
      expect(update).toHaveBeenCalledWith({
        morning_lead_minutes: 600,
        afternoon_lead_minutes: 240,
        min_students: 2,
        wait_until_minutes: 120,
      });
    });
  });

  it('shows the API validation message', async () => {
    const { DansshipAPIError } = await import('@core/api');
    vi.spyOn(DansshipAPI.instructorConfirmationAdmin, 'updateSettings').mockResolvedValue({
      ok: false,
      error: new DansshipAPIError({ error_code: 'INSTRUCTOR_CONFIRMATION_SETTINGS_INVALID' } as never, 422),
    } as never);
    render(<InstructorConfirmationSettingsCard />);

    const minimum = await screen.findByLabelText('Mínimo de inscritos para confirmar una clase');

    fireEvent.change(minimum, { target: { value: '3' } });
    const save = screen.getByRole('button', { name: 'Guardar' });

    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);

    expect(
      await screen.findByText(
        'La anticipación y la hora límite deben estar entre 30 min y 24 h, y el mínimo debe ser al menos 1.',
      ),
    ).toBeInTheDocument();
  });

  it('shows the wait limit with its label and explains when the API says it is not before the send time', async () => {
    const { DansshipAPIError } = await import('@core/api');
    vi.spyOn(DansshipAPI.instructorConfirmationAdmin, 'updateSettings').mockResolvedValue({
      ok: false,
      error: new DansshipAPIError({ error_code: 'INSTRUCTOR_CONFIRMATION_WAIT_NOT_BEFORE_LEAD' } as never, 422),
    } as never);
    render(<InstructorConfirmationSettingsCard />);

    expect(await screen.findByText('Hora límite de espera')).toBeInTheDocument();

    const minimum = await screen.findByLabelText('Mínimo de inscritos para confirmar una clase');

    fireEvent.change(minimum, { target: { value: '3' } });
    const save = screen.getByRole('button', { name: 'Guardar' });

    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);

    expect(
      await screen.findByText(
        'La hora límite de espera debe ser menor que las dos anticipaciones; si no, ya habría pasado cuando sale el aviso.',
      ),
    ).toBeInTheDocument();
  });
});
