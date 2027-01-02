import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AchievementsPanel } from './achievements-panel';
import { ChallengesPanel } from './challenges-panel';
import { LostRhythmPanel } from './lost-rhythm-panel';
import { MedalTypesPanel } from './medal-types-panel';
import { RedemptionsPanel } from './redemptions-panel';
import { RewardsSettingsForm } from './rewards-settings-form';

import { DansshipAPI, type AdminAchievement, type AdminMedalType, type MedalLevel } from '@core/api';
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
  free_class_grace_days: 30,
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

const medalType = (extra: Partial<AdminMedalType> = {}): AdminMedalType => {
  const hasPodium = extra.has_podium ?? true;
  const levels: Array<MedalLevel> = hasPodium ? ['bronze', 'silver', 'gold'] : ['gold'];

  return {
    id: 't1',
    name: 'Estrella con podio',
    shape: 'star',
    has_podium: hasPodium,
    levels: levels.map(level => ({ level, image_url: null, image_sizes: null })),
    achievements: 0,
    ...extra,
  };
};

describe('MedalTypesPanel', () => {
  const renderPanel = (type: AdminMedalType) => {
    vi.spyOn(DansshipAPI.rewardsAdmin, 'getMedalTypes').mockResolvedValue(ok([type]));
    const save = vi.spyOn(DansshipAPI.rewardsAdmin, 'saveMedalType').mockResolvedValue(ok(type));
    render(<MedalTypesPanel />);

    return save;
  };

  it('creates a type and uploads the chosen picture', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:medal'), revokeObjectURL: vi.fn() }));
    const save = renderPanel(medalType());
    const upload = vi.spyOn(DansshipAPI.rewardsAdmin, 'uploadMedalImage').mockResolvedValue();
    const file = new File(['x'], 'plata.png', { type: 'image/png' });

    expect(await screen.findByText('Estrella · Bronce, plata y oro')).toBeInTheDocument();
    expect(screen.getByText('Ningún logro lo usa todavía')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Crear tipo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar tipo' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe el nombre del tipo.');
    expect(save).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: ' Hexágono ' } });
    fireEvent.click(screen.getByLabelText('Hexagonal'));
    fireEvent.change(screen.getByLabelText('Imagen de Plata'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar tipo' }));

    await waitFor(() => expect(upload).toHaveBeenCalledWith('t1', 'silver', file));
    expect(upload).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ name: 'Hexágono', shape: 'hexagon', has_podium: true }, undefined);
  });

  it('locks the levels of a type in use and goes back to the standard medal', async () => {
    const type = medalType({ achievements: 2 });
    type.levels[0].image_url = 'https://img/bronce.webp';
    const save = renderPanel(type);
    const remove = vi.spyOn(DansshipAPI.rewardsAdmin, 'deleteMedalImage').mockResolvedValue(ok(type));

    fireEvent.click(await screen.findByRole('button', { name: 'Editar Estrella con podio' }));
    expect(screen.getByLabelText('Solo oro')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Usar la estándar en Bronce' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar tipo' }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith('t1', 'bronze'));
    expect(save).toHaveBeenCalledWith({ name: 'Estrella con podio', shape: 'star', has_podium: true }, 't1');
  });
});

describe('AchievementsPanel', () => {
  const LEVELS = [
    { level: 'bronze', goal: 4, points: 10, message: 'Uno' },
    { level: 'silver', goal: 8, points: 15, message: 'Dos' },
    { level: 'gold', goal: 16, points: 25, message: 'Tres' },
  ] as AdminAchievement['levels'];
  const achievement = (extra: Partial<AdminAchievement> = {}): AdminAchievement => ({
    id: 'l1',
    name: 'Constancia',
    audience: 'student',
    metric: 'classes_attended',
    period: 'month',
    medal_type: medalType(),
    counts_from: null,
    limit_date: null,
    participant_type_id: null,
    participant_type_name: null,
    event_id: null,
    event_name: null,
    levels: LEVELS,
    is_active: true,
    is_locked: true,
    winners: 58,
    ...extra,
  });

  const renderPanel = (item = achievement()) => {
    vi.spyOn(DansshipAPI.rewardsAdmin, 'getSettings').mockResolvedValue(ok(settings));
    vi.spyOn(DansshipAPI.rewardsAdmin, 'getMedalTypes').mockResolvedValue(
      ok([medalType(), medalType({ id: 't2', name: 'Círculo de oro', shape: 'circle', has_podium: false })]),
    );
    vi.spyOn(DansshipAPI.rewardsAdmin, 'getAchievementOptions').mockResolvedValue(
      ok({
        metrics: [
          {
            metric: 'classes_attended',
            audience: 'student',
            periods: ['month', 'year', 'unlimited', 'since_date'],
          },
          { metric: 'event_participation', audience: 'student', periods: ['once'] },
          { metric: 'classes_taught', audience: 'instructor', periods: ['month', 'year', 'unlimited', 'since_date'] },
        ],
        events: [],
      }),
    );
    vi.spyOn(DansshipAPI.rewardsAdmin, 'getAchievements').mockResolvedValue(
      ok({ items: [item], total: 1, limit: 20, offset: 0 }),
    );

    render(<AchievementsPanel />);

    return vi.spyOn(DansshipAPI.rewardsAdmin, 'saveAchievement').mockResolvedValue(ok(item));
  };

  const open = async (name: string) => {
    const button = await screen.findByRole('button', { name });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
  };

  it('lists what it takes and only changes the values of one already turned on', async () => {
    const save = renderPanel();

    expect(await screen.findByText('4 · 8 · 16 clases')).toBeInTheDocument();
    expect(screen.getByText('10 · 15 · 25')).toBeInTheDocument();
    await open('Editar Constancia');
    expect(screen.getByLabelText('Qué se cuenta')).toBeDisabled();
    expect(screen.getByLabelText('Periodo')).toBeDisabled();
    expect(screen.getByText(/quien llega a oro recibe 50 en total/)).toBeInTheDocument();
    expect(screen.getByText(/vencido hace 30 días o menos/)).toBeInTheDocument();

    const [bronzeGoal] = screen.getAllByLabelText('Clases');
    fireEvent.change(bronzeGoal, { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar logro' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Cada nivel debe pedir más que el anterior.');

    fireEvent.change(bronzeGoal, { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar logro' }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({
          metric: 'classes_attended',
          period: 'month',
          medal_type_id: 't1',
          counts_from: null,
          levels: [{ ...LEVELS[0], goal: 5 }, LEVELS[1], LEVELS[2]],
        }),
        'l1',
      ),
    );
  });

  it('asks again for the event of a copy when it is no longer offered', async () => {
    const save = renderPanel(
      achievement({
        name: 'Artista',
        metric: 'event_participation',
        period: 'once',
        medal_type: medalType({ id: 't2', has_podium: false }),
        event_id: 'e1',
        event_name: 'Clausura 2026',
        participant_type_id: 'p1',
        participant_type_name: 'Artistas',
        levels: [{ level: 'gold', goal: 1, points: 30, message: 'Subiste al escenario' }],
      }),
    );

    expect(await screen.findByText('Clausura 2026: Artistas')).toBeInTheDocument();
    await open('Duplicar Artista');
    expect(screen.getByLabelText('Nombre')).toHaveValue('Artista (copia)');
    expect(screen.queryByLabelText('Clases')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar logro' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Elige el evento y cómo participó.');
    expect(save).not.toHaveBeenCalled();
  });

  it('turns one off', async () => {
    renderPanel();
    const setActive = vi.spyOn(DansshipAPI.rewardsAdmin, 'setAchievementActive').mockResolvedValue(ok({}));
    fireEvent.click(await screen.findByRole('switch', { name: 'Activar Constancia' }));

    await waitFor(() => expect(setActive).toHaveBeenCalledWith('l1', false));
  });
});
