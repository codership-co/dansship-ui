import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RewardsHistoryTab } from './rewards-history-tab';
import { RewardsRedeemTab } from './rewards-redeem-tab';
import { RewardsSummaryTab } from './rewards-summary-tab';
import { shareCardImage } from './share-card-image';

import { DansshipAPI, type RewardCatalog, type RewardChallengeProgress, type RewardSummary } from '@core/api';
import '@core/i18n';

// jsdom has no canvas.
vi.mock('./share-card-image', () => ({ shareCardImage: vi.fn() }));

const ok = (data: unknown) => ({ ok: true, data, error: null }) as never;
const page = (items: Array<unknown>, total = items.length) => ok({ items, total, limit: 5, offset: 0 });

const summary = (extra: Partial<RewardSummary> = {}): RewardSummary => ({
  profile: 'student',
  year: 2027,
  counting_starts_on: '2027-01-01',
  people: [{ user_id: 'u1', name: 'Camila', is_self: true }],
  person_user_id: 'u1',
  balance: 280,
  expiring: null,
  year_points_expire_on: '2028-03-31',
  class_points_cost: 300,
  class_missing_points: 20,
  can_redeem_merch: true,
  student: {
    streak: {
      current_weeks: 9,
      best_weeks: 11,
      previous_year_best_weeks: null,
      protection_weeks_left: 1,
      attended_this_week: true,
    },
    classes_this_year: 36,
    classes_total: 36,
  },
  team: null,
  challenges: [],
  first_steps: null,
  can_share: true,
  referral_code: 'CAMI4821',
  medals: [],
  rate_groups: [{ audience: 'student', rates: [{ reason: 'late_cancel', points: 3, count: 60 }] }],
  ...extra,
});

const catalog = (extra: Partial<RewardCatalog> = {}): RewardCatalog => ({
  balance: 350,
  class_offer: {
    points_cost: 300,
    missing_points: 0,
    balance_after: 50,
    validity_days: 30,
    limited_by_plan: true,
    class_group_names: ['Baile'],
    classes: [{ id: 'c1', name: 'Salsa', class_group_name: 'Baile' }],
  },
  products: [
    {
      id: 'p1',
      name: 'Termo',
      description: null,
      image_url: null,
      is_available: true,
      points_cost: 400,
      missing_points: 50,
      balance_after: null,
    },
  ],
  ...extra,
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('RewardsSummaryTab', () => {
  const renderTab = (data: RewardSummary, onSelectPerson = vi.fn()) =>
    render(<RewardsSummaryTab summary={data} onSelectPerson={onSelectPerson} onRedeem={vi.fn()} />);

  it('shows the balance, the streak and how to earn points', () => {
    renderTab(summary());

    expect(screen.getByText('280')).toBeInTheDocument();
    expect(screen.getByText('Te faltan 20 para una clase.')).toBeInTheDocument();
    expect(screen.getByText('9 semanas')).toBeInTheDocument();
    expect(screen.getByText('Tu mejor racha es de 11. Te queda 1 semana de protección.')).toBeInTheDocument();
    expect(screen.getByText(/mínimo 1 hora antes/)).toBeInTheDocument();
    expect(screen.getByText(/hasta el 31 de marzo del siguiente/)).toBeInTheDocument();
  });

  const challenge = (extra: Partial<RewardChallengeProgress> = {}): RewardChallengeProgress => ({
    id: 'c1',
    name: 'Junio en movimiento',
    description: null,
    goal_type: 'classes',
    points: 40,
    starts_on: '2027-06-01',
    ends_on: '2027-06-30',
    class_names: [],
    current: 2,
    target: 8,
    is_completed: false,
    needs_paid_class: false,
    ...extra,
  });

  it('shows a running challenge with its goal and progress', () => {
    renderTab(summary({ challenges: [challenge()] }));

    expect(screen.getByText('Reto · 1 al 30 de junio')).toBeInTheDocument();
    expect(screen.getByText('+40 puntos')).toBeInTheDocument();
    expect(screen.getByText('Asiste a 8 clases.')).toBeInTheDocument();
    expect(screen.getByText('2 de 8 clases')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Compartir Junio en movimiento' })).not.toBeInTheDocument();
  });

  it('says when a completed challenge still needs a paid class', () => {
    renderTab(
      summary({
        challenges: [
          challenge({
            goal_type: 'selected_classes',
            class_names: ['Pole', 'Silks'],
            current: 2,
            target: 2,
            is_completed: true,
            needs_paid_class: true,
          }),
        ],
      }),
    );

    expect(screen.getByText('¡Lo lograste! 2 de 2 clases de Pole o Silks')).toBeInTheDocument();
    expect(screen.getByText(/necesitas al menos una clase de un plan pagado/)).toBeInTheDocument();
  });

  it('shows the first steps of someone new', () => {
    renderTab(
      summary({
        first_steps: {
          points: 30,
          is_completed: false,
          steps: [
            { code: 'first_class', is_done: true },
            { code: 'rate_class', is_done: false },
          ],
        },
      }),
    );

    expect(screen.getByText('+30 puntos al completarlos')).toBeInTheDocument();
    expect(screen.getAllByText('Listo')).toHaveLength(1);
    expect(screen.getByText('Califica una clase')).toBeInTheDocument();
  });

  it('makes the card with the name and the referral code, and shares the file', async () => {
    vi.mocked(shareCardImage).mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:card', revokeObjectURL: vi.fn() }));
    const share = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { canShare: () => true, share });
    renderTab(summary());

    fireEvent.click(screen.getByRole('button', { name: 'Compartir Tu racha' }));
    expect(await screen.findByRole('img')).toHaveAttribute(
      'alt',
      'Camila lo logró: 9 semanas seguidas, bailando en Dansship',
    );
    expect(shareCardImage).toHaveBeenCalledWith(expect.objectContaining({ referralCode: 'CAMI4821' }));
    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }));

    await waitFor(() => expect(share).toHaveBeenCalledWith({ files: [expect.any(File)] }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    Object.assign(navigator, { canShare: undefined, share: undefined });
  });

  it('never offers to share the achievements of a minor', () => {
    renderTab(
      summary({
        can_share: false,
        referral_code: null,
        challenges: [challenge({ current: 8, is_completed: true })],
      }),
    );

    expect(screen.queryByRole('button', { name: /Compartir/ })).not.toBeInTheDocument();
  });

  it('explains to a guardian that the points of a minor are in their own account', () => {
    const onSelectPerson = vi.fn();
    renderTab(
      summary({
        people: [
          { user_id: 'u1', name: 'Camila', is_self: true },
          { user_id: 'u2', name: 'Sara', is_self: false },
        ],
        person_user_id: 'u2',
        balance: null,
      }),
      onSelectPerson,
    );

    expect(screen.getByText(/Los puntos de las clases de Sara llegan a tu cuenta/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Canjear puntos' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Camila' }));
    expect(onSelectPerson).toHaveBeenCalledWith('u1');
  });

  it('shows an instructor the classes taught and only their rates', () => {
    renderTab(
      summary({
        profile: 'instructor',
        class_points_cost: null,
        class_missing_points: null,
        student: null,
        team: {
          classes_taught_this_year: 96,
          same_day_attendance_this_year: 80,
          team_since: '2026-08-01',
          months_in_team: 10,
        },
        rate_groups: [{ audience: 'instructor', rates: [{ reason: 'class_taught', points: 3, count: null }] }],
      }),
    );

    expect(screen.getByText('96 en 2027')).toBeInTheDocument();
    expect(screen.getByText('Desde agosto de 2026.')).toBeInTheDocument();
    expect(screen.getByText('Dictar una clase')).toBeInTheDocument();
    expect(screen.getByText('Ya te alcanza para merch.')).toBeInTheDocument();
    expect(screen.queryByText('Asistir a una clase de tu plan')).not.toBeInTheDocument();
  });
});

describe('RewardsRedeemTab', () => {
  const onFailed = vi.fn();

  afterEach(() => onFailed.mockReset());

  it('redeems a class with the cost on the screen, after confirming', async () => {
    vi.spyOn(DansshipAPI.rewards, 'getCatalog').mockResolvedValue(ok(catalog()));
    const redeem = vi.spyOn(DansshipAPI.rewards, 'redeem').mockResolvedValue(ok({}));
    const onRedeemed = vi.fn();
    render(<RewardsRedeemTab needsPlan onRedeemed={onRedeemed} onFailed={onFailed} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Canjear por 300 puntos' }));
    expect(screen.getByText('Te quedarán 50 puntos.')).toBeInTheDocument();
    expect(redeem).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Canjear' }));

    await waitFor(() => expect(onRedeemed).toHaveBeenCalled());
    expect(redeem).toHaveBeenCalledWith({ kind: 'class', expected_points: 300, request_id: expect.any(String) });
  });

  it('blocks a product that costs more than the balance', async () => {
    vi.spyOn(DansshipAPI.rewards, 'getCatalog').mockResolvedValue(ok(catalog()));
    render(<RewardsRedeemTab needsPlan onRedeemed={vi.fn()} onFailed={vi.fn()} />);

    expect(await screen.findByRole('button', { name: 'Termo: Canjear por 400 puntos' })).toBeDisabled();
    expect(screen.getByText('Te faltan 50 puntos')).toBeInTheDocument();
  });

  it('reads the catalog again when the redemption is rejected', async () => {
    const getCatalog = vi.spyOn(DansshipAPI.rewards, 'getCatalog').mockResolvedValue(ok(catalog()));
    vi.spyOn(DansshipAPI.rewards, 'redeem').mockResolvedValue({
      ok: false,
      status: 409,
      data: null,
      error: { body: { error_code: 'REWARDS_COST_CHANGED' } },
    } as never);
    const onRedeemed = vi.fn();
    render(<RewardsRedeemTab needsPlan onRedeemed={onRedeemed} onFailed={onFailed} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Canjear por 300 puntos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Canjear' }));

    await waitFor(() => expect(getCatalog).toHaveBeenCalledTimes(2));
    expect(onRedeemed).not.toHaveBeenCalled();
    expect(onFailed).toHaveBeenCalled();
  });

  it('retries with the same id when the answer was lost, even after closing the dialog', async () => {
    vi.spyOn(DansshipAPI.rewards, 'getCatalog').mockResolvedValue(ok(catalog()));
    const lost = { ok: false, status: 0, data: null, error: {} } as never;
    const redeem = vi
      .spyOn(DansshipAPI.rewards, 'redeem')
      .mockResolvedValueOnce(lost)
      .mockResolvedValueOnce(lost)
      .mockResolvedValue(ok({}));
    const onRedeemed = vi.fn();
    render(<RewardsRedeemTab needsPlan onRedeemed={onRedeemed} onFailed={onFailed} />);
    const open = async () => fireEvent.click(await screen.findByRole('button', { name: 'Canjear por 300 puntos' }));
    const accept = async () => {
      await waitFor(() => expect(screen.getByRole('button', { name: 'Canjear' })).toBeEnabled());
      fireEvent.click(screen.getByRole('button', { name: 'Canjear' }));
    };

    await open();
    await accept();
    await waitFor(() => expect(redeem).toHaveBeenCalledTimes(1));
    await accept();
    await waitFor(() => expect(redeem).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Volver' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(onFailed).toHaveBeenCalledTimes(1);
    await open();
    await accept();

    await waitFor(() => expect(onRedeemed).toHaveBeenCalled());
    expect(new Set(redeem.mock.calls.map(([payload]) => payload.request_id)).size).toBe(1);
  });

  it.each([
    [true, true, /Por ahora no hay clases/],
    [true, false, /último plan pagado/],
    [false, false, /Por ahora no hay clases/],
  ])('explains why there is no class (needs plan %s, has plan %s)', async (needsPlan, hasPlan, text) => {
    const offer = { ...catalog().class_offer!, classes: [], limited_by_plan: hasPlan };
    vi.spyOn(DansshipAPI.rewards, 'getCatalog').mockResolvedValue(ok(catalog({ class_offer: offer })));
    render(<RewardsRedeemTab needsPlan={needsPlan} onRedeemed={vi.fn()} onFailed={vi.fn()} />);

    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('offers only merch when there is no class for this person', async () => {
    vi.spyOn(DansshipAPI.rewards, 'getCatalog').mockResolvedValue(ok(catalog({ class_offer: null })));
    render(<RewardsRedeemTab needsPlan onRedeemed={vi.fn()} onFailed={vi.fn()} />);

    expect(await screen.findByText(/tus puntos son para merch/)).toBeInTheDocument();
    expect(screen.queryByText('Una clase')).not.toBeInTheDocument();
  });
});

describe('RewardsHistoryTab', () => {
  const redemption = (extra: Record<string, unknown>) => ({
    id: 'r1',
    kind: 'merch',
    item_name: 'Termo',
    points_cost: 120,
    status: 'pending_pickup',
    status_at: null,
    created_at: '2027-05-01T15:00:00Z',
    ...extra,
  });
  const renderTab = (onChanged = vi.fn()) =>
    render(
      <MemoryRouter>
        <RewardsHistoryTab onChanged={onChanged} />
      </MemoryRouter>,
    );

  it('cancels merch that was not picked up, after confirming', async () => {
    vi.spyOn(DansshipAPI.rewards, 'getRedemptions').mockResolvedValue(page([redemption({})]));
    vi.spyOn(DansshipAPI.rewards, 'getMovements').mockResolvedValue(page([]));
    const cancel = vi.spyOn(DansshipAPI.rewards, 'cancelRedemption').mockResolvedValue(ok({}));
    const onChanged = vi.fn();
    renderTab(onChanged);

    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar canje' }));
    expect(screen.getByText('Termo. Te devolvemos 120 puntos.')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Cancelar canje' }).at(-1)!);

    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(cancel).toHaveBeenCalledWith('r1');
  });

  it('lets book an available class but not cancel it', async () => {
    vi.spyOn(DansshipAPI.rewards, 'getRedemptions').mockResolvedValue(
      page([redemption({ kind: 'class', item_name: 'Baile', status: 'available', status_at: '2027-07-09T04:59:59Z' })]),
    );
    vi.spyOn(DansshipAPI.rewards, 'getMovements').mockResolvedValue(page([]));
    renderTab();

    expect(await screen.findByText('Una clase')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reservar clase' })).toHaveAttribute('href', '/classes');
    expect(screen.queryByRole('button', { name: 'Cancelar canje' })).not.toBeInTheDocument();
  });

  it('asks for five rows at a time', async () => {
    const getMovements = vi.spyOn(DansshipAPI.rewards, 'getMovements').mockResolvedValue(page([], 12));
    vi.spyOn(DansshipAPI.rewards, 'getRedemptions').mockResolvedValue(page([]));
    renderTab();

    expect(await screen.findByText('Aún no has canjeado puntos.')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await waitFor(() => expect(getMovements).toHaveBeenLastCalledWith({ limit: 5, offset: 5 }));
  });
});
