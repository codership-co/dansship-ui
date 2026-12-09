import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { InstructorConfirmationCard } from './instructor-confirmation-card';

import { DansshipAPI, type InstructorConfirmationRule } from '@core/api';
import '@core/i18n';

vi.mock('@contexts', () => ({ useOrPermissions: () => true }));

const SUNDAY_MORNING: InstructorConfirmationRule = {
  id: 'r1',
  weekday: 6,
  day_part: 'morning',
  timing: 'fixed_time',
  lead_minutes: null,
  send_time: '20:00:00',
  days_before: 1,
  updated_at: '2026-11-26T20:00:00Z',
};

const WEDNESDAY_AFTERNOON: InstructorConfirmationRule = {
  id: 'r2',
  weekday: 2,
  day_part: 'afternoon',
  timing: 'lead',
  lead_minutes: 120,
  send_time: null,
  days_before: null,
  updated_at: '2026-11-26T20:00:00Z',
};

function mockRules(rules: Array<InstructorConfirmationRule>) {
  vi.spyOn(DansshipAPI.instructorConfirmationAdmin, 'getRules').mockResolvedValue({
    ok: true,
    data: { instructor_profile_id: 'profile-1', min_students: 3, rules },
  } as never);
}

function renderCard() {
  return render(
    <MemoryRouter>
      <InstructorConfirmationCard instructorProfileId='profile-1' instructorName='Camila' />
    </MemoryRouter>,
  );
}

describe('InstructorConfirmationCard', () => {
  beforeEach(() => {
    vi.spyOn(DansshipAPI.instructorConfirmationAdmin, 'getSettings').mockResolvedValue({
      ok: true,
      data: {
        morning_lead_minutes: 600,
        afternoon_lead_minutes: 240,
        min_students: 1,
        wait_until_minutes: 120,
        updated_at: null,
      },
    } as never);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows the general rule and the empty state', async () => {
    mockRules([]);
    renderCard();

    expect(await screen.findByText('Sin excepciones: recibe el aviso con la regla general.')).toBeInTheDocument();
    expect(await screen.findByText(/mañana 10 h antes · tarde 4 h antes/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver o cambiar la regla general' })).toHaveAttribute(
      'href',
      '/admin/reports?tab=notifications',
    );
  });

  it('lists each exception with its timing and the auto-cancel badge', async () => {
    mockRules([WEDNESDAY_AFTERNOON, SUNDAY_MORNING]);
    renderCard();

    expect(await screen.findByText('Miércoles · Tarde')).toBeInTheDocument();
    expect(screen.getByText('→ 2 h antes de la primera clase')).toBeInTheDocument();
    expect(screen.getByText('→ A las 8:00 p. m. del día anterior')).toBeInTheDocument();
    expect(screen.getAllByText('Cancela automáticamente')).toHaveLength(2);
    // The minimum comes with the rules, not from the general-rule permission.
    expect(screen.getByText(/no llegan a 3 inscritos/)).toBeInTheDocument();
  });

  it('removing an exception puts the rest of the set', async () => {
    mockRules([WEDNESDAY_AFTERNOON, SUNDAY_MORNING]);
    const replace = vi.spyOn(DansshipAPI.instructorConfirmationAdmin, 'replaceRules').mockResolvedValue({
      ok: true,
      data: { instructor_profile_id: 'profile-1', min_students: 3, rules: [] },
    } as never);
    renderCard();

    fireEvent.click(await screen.findByRole('button', { name: 'Quitar Domingo · Mañana' }));
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Quitar' }));

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith('profile-1', [
        { weekday: 2, day_part: 'afternoon', timing: 'lead', lead_minutes: 120 },
      ]);
    });
  });

  it('adding an exception for two days and both parts merges it into the set', async () => {
    mockRules([SUNDAY_MORNING]);
    const replace = vi.spyOn(DansshipAPI.instructorConfirmationAdmin, 'replaceRules').mockResolvedValue({
      ok: true,
      data: { instructor_profile_id: 'profile-1', min_students: 3, rules: [] },
    } as never);
    renderCard();

    fireEvent.click(await screen.findByRole('button', { name: '+ Agregar excepción' }));
    const dialog = await screen.findByRole('dialog');
    const save = within(dialog).getByRole('button', { name: 'Guardar' });

    expect(save).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lunes' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Domingo' }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Ambas/ }));

    expect(within(dialog).getByText(/Ya hay una excepción para Domingo · Mañana/)).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        'Un lunes con primera clase a las 9:00 a. m., el aviso sale a las 7:00 a. m. y se cancelan las primeras clases sin el mínimo.',
      ),
    ).toBeInTheDocument();

    fireEvent.click(save);

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith('profile-1', [
        { weekday: 0, day_part: 'morning', timing: 'lead', lead_minutes: 120 },
        { weekday: 0, day_part: 'afternoon', timing: 'lead', lead_minutes: 120 },
        { weekday: 6, day_part: 'morning', timing: 'lead', lead_minutes: 120 },
        { weekday: 6, day_part: 'afternoon', timing: 'lead', lead_minutes: 120 },
      ]);
    });
  });

  it('a second save builds on what the first save returned, not on the old list', async () => {
    mockRules([]);
    const replace = vi.spyOn(DansshipAPI.instructorConfirmationAdmin, 'replaceRules').mockResolvedValueOnce({
      ok: true,
      data: { instructor_profile_id: 'profile-1', min_students: 3, rules: [SUNDAY_MORNING] },
    } as never);
    renderCard();

    fireEvent.click(await screen.findByRole('button', { name: '+ Agregar excepción' }));
    let dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Domingo' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Domingo · Mañana')).toBeInTheDocument();

    replace.mockResolvedValueOnce({
      ok: true,
      data: { instructor_profile_id: 'profile-1', min_students: 3, rules: [] },
    } as never);
    fireEvent.click(screen.getByRole('button', { name: '+ Agregar excepción' }));
    dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lunes' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(replace).toHaveBeenCalledTimes(2));
    expect(replace.mock.calls[1][1]).toEqual([
      { weekday: 0, day_part: 'morning', timing: 'lead', lead_minutes: 120 },
      { weekday: 6, day_part: 'morning', timing: 'fixed_time', send_time: '20:00', days_before: 1 },
    ]);
  });

  it('shows a retry when the exceptions cannot be loaded', async () => {
    vi.spyOn(DansshipAPI.instructorConfirmationAdmin, 'getRules').mockResolvedValue({
      ok: false,
      error: new Error('network'),
    } as never);
    renderCard();

    expect(
      await screen.findByText('No pudimos cargar el aviso de este instructor. Inténtalo de nuevo.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});
