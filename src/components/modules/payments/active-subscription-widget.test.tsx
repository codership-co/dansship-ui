import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import { MemoryRouter } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { ActiveSubscriptionWidget } from './active-subscription-widget';

import { DansshipAPI, type ActiveSubscription, type SubscriptionFreezePreview } from '@core/api';
import '@core/i18n';

// Today: Saturday 12 December 2026 in Bogotá.
const NOW = new Date('2026-12-12T15:00:00Z');

const plan: ActiveSubscription = {
  id: 'sub-1',
  plan_id: 'plan-1',
  status: 'active',
  plan_name_snapshot: 'Plan 12 clases',
  class_count_snapshot: 12,
  price_snapshot: 200000,
  expiration_policy_snapshot: 'from_purchase',
  remaining_classes: 7,
  start_date: '2026-12-02T05:00:00Z',
  expiration_date: '2026-12-21T04:59:59Z',
  original_price: 200000,
  final_price: 200000,
  freeze_enabled_snapshot: true,
  freeze_days_max_snapshot: 15,
  freeze_limit_snapshot: 1,
  freezes_used: 0,
  can_freeze: true,
  can_unfreeze: false,
};

const preview: SubscriptionFreezePreview = {
  days: 10,
  days_max: 15,
  freezes_remaining: 1,
  start_date: '2026-12-15',
  last_day: '2026-12-24',
  return_date: '2026-12-25',
  scheduled: true,
  starts_at: '2026-12-15T05:00:00Z',
  return_at: '2026-12-25T05:00:00Z',
  estimated_expiration: '2026-12-31T04:59:59Z',
  can_confirm: true,
  block: null,
  bookings: [],
};

// A tiny store standing in for the student session: a reload flips `isLoading` while the data stays.
let session = { subscriptions: [plan], isLoading: false };
const listeners = new Set<() => void>();
const setSession = (next: Partial<typeof session>) => {
  session = { ...session, ...next };
  listeners.forEach(listener => listener());
};
const reFetchSubscriptions = vi.fn(async () => {
  setSession({ isLoading: true });
  await Promise.resolve();
  setSession({
    isLoading: false,
    subscriptions: [
      {
        ...plan,
        can_freeze: false,
        scheduled_freeze: { start_date: '2026-12-15', last_day: '2026-12-24', return_date: '2026-12-25', days: 10 },
      },
    ],
  });
});

vi.mock('@contexts', () => ({
  useStudentSession: () => {
    const state = useSyncExternalStore(
      listener => {
        listeners.add(listener);

        return () => listeners.delete(listener);
      },
      () => session,
    );

    return {
      subscriptions: state.subscriptions,
      summary: { total_remaining_classes: 7, total_bonus_classes: 0, active_count: 1, frozen_count: 0 },
      isLoadingSubscriptions: state.isLoading,
      reFetchSubscriptions,
    };
  },
}));

describe('ActiveSubscriptionWidget freeze', () => {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    session = { subscriptions: [plan], isLoading: false };
  });

  it('keeps the success screen while the plans reload after a save', async () => {
    vi.spyOn(DansshipAPI.subscriptions, 'previewFreeze').mockResolvedValue({
      ok: true,
      data: preview,
      status: 200,
      error: null,
    } as never);
    vi.spyOn(DansshipAPI.subscriptions, 'freeze').mockResolvedValue({
      ok: true,
      data: plan,
      status: 200,
      error: null,
    } as never);

    render(
      <MemoryRouter>
        <ActiveSubscriptionWidget />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Congelar plan' }));
    fireEvent.change(screen.getByLabelText('¿Desde cuándo?'), { target: { value: '2026-12-15' } });
    fireEvent.click(screen.getByRole('checkbox'));

    const confirm = screen.getByRole('button', { name: 'Programar congelamiento' });

    await waitFor(() => expect(confirm).toBeEnabled());
    await act(async () => {
      fireEvent.click(confirm);
    });

    await waitFor(() => expect(reFetchSubscriptions).toHaveBeenCalled());
    expect(await screen.findByText('Tu congelamiento quedó programado')).toBeInTheDocument();
    expect(screen.queryByText('Ya tienes un congelamiento programado en este plan.')).not.toBeInTheDocument();
    // The card behind already shows the scheduled freeze, with short months.
    expect(screen.getByText(/del 15 dic al 24 dic · vuelves el 25 dic\./)).toBeInTheDocument();
  });
});
