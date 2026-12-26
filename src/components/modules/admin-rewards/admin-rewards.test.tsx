import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ChallengesPanel } from './challenges-panel';
import { LostRhythmPanel } from './lost-rhythm-panel';
import { RedemptionsPanel } from './redemptions-panel';
import { RewardsSettingsForm } from './rewards-settings-form';

import { DansshipAPI } from '@core/api';
import '@core/i18n';

const ok = (data: unknown) => ({ ok: true, data, error: null }) as never;

const SETTINGS = {
  points_class_attended: 10,
  points_class_rated: 2,
  points_first_steps: 30,
  points_streak: 20,
  points_early_renewal: 50,
  points_late_cancel: 3,
  late_cancel_min_notice_minutes: 60,
  points_class_taught: 3,
  points_same_day_attendance: 2,
  class_points_cost: 300,
  class_validity_days: 30,
  streak_protection_weeks: 2,
};
const settings = {
  ...SETTINGS,
  streak_block_weeks: 4,
  lost_rhythm_min_streak_weeks: 2,
  lost_rhythm_days: 14,
  classes: [
    { id: 'c1', name: 'Salsa', class_group_name: 'Baile', is_redeemable: true },
    { id: 'c2', name: 'Pole', class_group_name: 'Aéreos', is_redeemable: false },
  ],
};

// Radix's Checkbox and Switch measure themselves; jsdom has no ResizeObserver.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('RedemptionsPanel', () => {
  it('starts with the merch to pick up and delivers it after confirming', async () => {
    const getRedemptions = vi.spyOn(DansshipAPI.rewardsAdmin, 'getRedemptions').mockResolvedValue(
      ok({
        items: [
          {
            id: 'r1',
            kind: 'merch',
            item_name: 'Termo',
            points_cost: 120,
            status: 'pending_pickup',
            status_at: null,
            created_at: '2027-05-01T15:00:00Z',
            user_id: 'u1',
            user_name: 'Camila Ríos',
          },
        ],
        total: 1,
        limit: 20,
        offset: 0,
      }),
    );
    const deliver = vi.spyOn(DansshipAPI.rewardsAdmin, 'deliverRedemption').mockResolvedValue(ok({}));
    render(
      <MemoryRouter>
        <RedemptionsPanel />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Entregar' }));
    expect(getRedemptions).toHaveBeenCalledWith({ limit: 20, offset: 0, search: '', show: 'pending_pickup' });
    expect(screen.getByRole('link', { hidden: true, name: 'Camila Ríos' })).toHaveAttribute(
      'href',
      '/admin/users/u1?tab=rewards',
    );
    expect(deliver).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Entregar' }));
    await waitFor(() => expect(deliver).toHaveBeenCalledWith('r1'));
  });
});

describe('LostRhythmPanel', () => {
  it('writes to the guardian of a minor and hides WhatsApp without a phone', async () => {
    const person = {
      user_id: 'u1',
      name: 'Sara Ríos',
      is_minor: true,
      last_class_on: '2027-05-01',
      streak_weeks: 6,
      remaining_classes: 3,
      is_unlimited: false,
      plan_expires_on: '2099-05-30',
      contact_name: 'Camila',
      phone_country_code: '+57',
      phone_number: '3000000000',
    };
    vi.spyOn(DansshipAPI.rewardsAdmin, 'getSettings').mockResolvedValue(ok(settings));
    vi.spyOn(DansshipAPI.rewardsAdmin, 'getLostRhythm').mockResolvedValue(
      ok([person, { ...person, user_id: 'u2', name: 'Ana Gil', phone_number: null }]),
    );
    render(
      <MemoryRouter>
        <LostRhythmPanel />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/llevan 14 días o más/)).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: 'WhatsApp' });
    expect(links).toHaveLength(1);
    expect(decodeURIComponent(links[0].getAttribute('href') ?? '')).toMatch(
      /573000000000.*Hola, Camila.*Sara en Dansship/,
    );
  });
});

describe('RewardsSettingsForm', () => {
  it('saves the numbers and the classes that are on', async () => {
    vi.spyOn(DansshipAPI.rewardsAdmin, 'getSettings').mockResolvedValue(ok(settings));
    const update = vi.spyOn(DansshipAPI.rewardsAdmin, 'updateSettings').mockResolvedValue(ok(settings));
    render(<RewardsSettingsForm />);

    fireEvent.change(await screen.findByLabelText('Puntos por una clase'), { target: { value: '350' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Pole/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({
        ...SETTINGS,
        class_points_cost: 350,
        redeemable_class_ids: ['c1', 'c2'],
      }),
    );
  });

  it('rejects a class that costs nothing', async () => {
    vi.spyOn(DansshipAPI.rewardsAdmin, 'getSettings').mockResolvedValue(ok(settings));
    const update = vi.spyOn(DansshipAPI.rewardsAdmin, 'updateSettings').mockResolvedValue(ok(settings));
    render(<RewardsSettingsForm />);

    fireEvent.change(await screen.findByLabelText('Puntos por una clase'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Escribe un número entero entre 1 y');
    expect(update).not.toHaveBeenCalled();
  });
});

describe('ChallengesPanel', () => {
  const challenge = {
    id: 'r1',
    name: 'Mayo sin parar',
    description: null,
    goal_type: 'classes',
    goal: 8,
    starts_on: '2027-05-01',
    ends_on: '2027-05-31',
    points: 40,
    class_ids: [],
    class_names: [],
    is_active: true,
    is_locked: true,
    status: 'running',
    participants: 71,
    completed: 29,
  };
  const renderPanel = async (extra = {}) => {
    vi.spyOn(DansshipAPI.rewardsAdmin, 'getSettings').mockResolvedValue(ok(settings));
    vi.spyOn(DansshipAPI.rewardsAdmin, 'getChallenges').mockResolvedValue(
      ok({ items: [{ ...challenge, ...extra }], total: 1, limit: 20, offset: 0 }),
    );
    render(<ChallengesPanel />);
    await screen.findByText('Mayo sin parar');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crear reto' })).toBeEnabled());
  };
  const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

  it('lists the results and turns a challenge off', async () => {
    const setActive = vi.spyOn(DansshipAPI.rewardsAdmin, 'setChallengeActive').mockResolvedValue(ok({}));
    await renderPanel();

    expect(screen.getByText('1 al 31 de mayo de 2027')).toBeInTheDocument();
    expect(screen.getByText('71')).toBeInTheDocument();
    expect(screen.getByText('En curso')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: 'Activar Mayo sin parar' }));
    await waitFor(() => expect(setActive).toHaveBeenCalledWith('r1', false));
  });

  it('leaves a finished challenge only to duplicate', async () => {
    await renderPanel({ status: 'finished' });

    expect(screen.getByRole('switch')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Editar Mayo sin parar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Duplicar Mayo sin parar' })).toBeEnabled();
  });

  it('changes only the texts of one already turned on', async () => {
    const update = vi.spyOn(DansshipAPI.rewardsAdmin, 'updateChallenge').mockResolvedValue(ok({}));
    await renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Editar Mayo sin parar' }));
    expect(screen.getByLabelText('Cuántas clases')).toBeDisabled();
    fill('Nombre', 'Mayo en movimiento');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar reto' }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        'r1',
        expect.objectContaining({ name: 'Mayo en movimiento', goal: 8, starts_on: '2027-05-01' }),
      ),
    );
  });

  it('duplicates with new dates and checks them', async () => {
    const create = vi.spyOn(DansshipAPI.rewardsAdmin, 'createChallenge').mockResolvedValue(ok({}));
    await renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Duplicar Mayo sin parar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar reto' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Completa el nombre');
    fill('Desde', '2099-12-15');
    fill('Hasta', '2100-01-15');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar reto' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('en el mismo año');
    expect(create).not.toHaveBeenCalled();
    fill('Hasta', '2099-12-31');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar reto' }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        name: 'Mayo sin parar (copia)',
        description: null,
        goal_type: 'classes',
        goal: 8,
        starts_on: '2099-12-15',
        ends_on: '2099-12-31',
        points: 40,
        class_ids: [],
      }),
    );
  });
});
