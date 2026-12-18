import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { FreezeSubscriptionDialog } from './freeze-subscription-dialog';

import {
  DansshipAPI,
  DansshipAPIError,
  type ActiveSubscription,
  type DansshipResponseError,
  type SubscriptionFreezePreview,
} from '@core/api';
import '@core/i18n';

const subscription: ActiveSubscription = {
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

const okPreview: SubscriptionFreezePreview = {
  days: 10,
  days_max: 15,
  freezes_remaining: 1,
  starts_at: '2026-12-12T15:00:00Z',
  return_at: '2026-12-22T15:00:00Z',
  estimated_expiration: '2026-12-31T04:59:59Z',
  can_confirm: true,
  block: null,
  bookings: [],
};

const withBooking: SubscriptionFreezePreview = {
  ...okPreview,
  can_confirm: false,
  block: 'bookings',
  bookings: [
    {
      booking_id: 'b-1',
      class_name: 'Pole Flow',
      starts_at: '2026-12-15T23:00:00Z',
      attendee_name: 'Sofía',
      for_someone_else: true,
      loses_credit: true,
    },
  ],
};

function ok<T>(data: T) {
  return { ok: true as const, data, status: 200, error: null };
}

function failure(code: string) {
  const body = {
    category: 'CONFLICT',
    error_code: code,
    message: 'conflict',
    status: 409,
    timestamp: '',
    path: '/subscriptions/sub-1/freeze',
    details: { next_action: '', resend_verification_endpoint: '' },
    request_id: null,
    trace_id: null,
  } as unknown as DansshipResponseError;

  return { ok: false as const, data: null, status: 409, error: new DansshipAPIError(body, 409, 'conflict') };
}

function renderDialog(props: Partial<Parameters<typeof FreezeSubscriptionDialog>[0]> = {}) {
  const onDone = vi.fn();
  const onClose = vi.fn();

  render(
    <MemoryRouter>
      <FreezeSubscriptionDialog
        subscription={subscription}
        mode='freeze'
        audience='student'
        onClose={onClose}
        onDone={onDone}
        {...props}
      />
    </MemoryRouter>,
  );

  return { onDone, onClose };
}

describe('FreezeSubscriptionDialog', () => {
  beforeAll(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('confirms the pause with the chosen days', async () => {
    vi.spyOn(DansshipAPI.subscriptions, 'previewFreeze').mockResolvedValue(ok(okPreview) as never);
    const freeze = vi
      .spyOn(DansshipAPI.subscriptions, 'freeze')
      .mockResolvedValue(ok({ ...subscription, status: 'frozen' }) as never);
    const { onDone, onClose } = renderDialog();

    const confirm = screen.getByRole('button', { name: 'Confirmar congelamiento' });

    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(freeze).toHaveBeenCalledWith('sub-1', 10);
    expect(onClose).toHaveBeenCalled();
    expect(
      screen.getByText('Al confirmar, usarás tu oportunidad de congelamiento, incluso si decides volver hoy.'),
    ).toBeInTheDocument();
  });

  it('lists the bookings inside the pause and keeps confirm disabled', async () => {
    vi.spyOn(DansshipAPI.subscriptions, 'previewFreeze').mockResolvedValue(ok(withBooking) as never);
    renderDialog();

    expect(await screen.findByText('Tienes reservas durante estos días.')).toBeInTheDocument();
    expect(screen.getByText(/Pole Flow/)).toHaveTextContent('Sofía');
    expect(screen.getByText(/Pole Flow/)).toHaveTextContent('perderás el crédito');
    expect(screen.getByRole('button', { name: 'Ir a Mis reservas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar congelamiento' })).toBeDisabled();
  });

  it('uses the admin endpoints and hides the student shortcut', async () => {
    const studentPreview = vi.spyOn(DansshipAPI.subscriptions, 'previewFreeze');
    const adminPreview = vi
      .spyOn(DansshipAPI.subscriptionsAdmin, 'previewFreeze')
      .mockResolvedValue(ok(withBooking) as never);
    renderDialog({ audience: 'admin' });

    expect(await screen.findByText('Tienes reservas durante estos días.')).toBeInTheDocument();
    expect(adminPreview).toHaveBeenCalledWith('sub-1', 10);
    expect(studentPreview).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Ir a Mis reservas' })).not.toBeInTheDocument();
  });

  it('shows the real reason when the pause is rejected after the preview', async () => {
    vi.spyOn(DansshipAPI.subscriptions, 'previewFreeze').mockResolvedValue(ok(okPreview) as never);
    vi.spyOn(DansshipAPI.subscriptions, 'freeze').mockResolvedValue(
      failure('SUBSCRIPTION_FREEZE_RECOVERY_PENDING') as never,
    );
    const { onDone } = renderDialog();

    const confirm = screen.getByRole('button', { name: 'Confirmar congelamiento' });

    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);

    expect(await screen.findByText(/Tienes una recuperación de clases en revisión/)).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('loads the preview again when a booking appeared after it', async () => {
    const preview = vi
      .spyOn(DansshipAPI.subscriptions, 'previewFreeze')
      .mockResolvedValueOnce(ok(okPreview) as never)
      .mockResolvedValueOnce(ok(withBooking) as never);
    vi.spyOn(DansshipAPI.subscriptions, 'freeze').mockResolvedValue(failure('SUBSCRIPTION_FREEZE_BOOKINGS') as never);
    renderDialog();

    const confirm = screen.getByRole('button', { name: 'Confirmar congelamiento' });

    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);

    expect(await screen.findByText('Tienes reservas durante estos días.')).toBeInTheDocument();
    expect(preview).toHaveBeenCalledTimes(2);
  });

  it('shows the days added before an early return, and none on the same day', async () => {
    vi.spyOn(DansshipAPI.subscriptions, 'previewUnfreeze').mockResolvedValue(
      ok({ recognized_days: 0, expiration_date: '2026-12-21T04:59:59Z', freezes_remaining: 0 }) as never,
    );
    const unfreeze = vi
      .spyOn(DansshipAPI.subscriptions, 'unfreeze')
      .mockResolvedValue(ok({ ...subscription, status: 'active' }) as never);
    const { onDone } = renderDialog({ mode: 'unfreeze', subscription: { ...subscription, status: 'frozen' } });

    expect(await screen.findByText(/la fecha de vencimiento no cambiará/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Descongelar plan' }));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(unfreeze).toHaveBeenCalledWith('sub-1');
  });

  it('closes quietly when the plan already came back on its own', async () => {
    vi.spyOn(DansshipAPI.subscriptions, 'previewUnfreeze').mockResolvedValue(
      ok({ recognized_days: 2, expiration_date: '2026-12-23T04:59:59Z', freezes_remaining: 0 }) as never,
    );
    vi.spyOn(DansshipAPI.subscriptions, 'unfreeze').mockResolvedValue(failure('SUBSCRIPTION_NOT_FROZEN') as never);
    const { onDone, onClose } = renderDialog({ mode: 'unfreeze', subscription: { ...subscription, status: 'frozen' } });

    const button = await screen.findByRole('button', { name: 'Descongelar plan' });

    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(onClose).toHaveBeenCalled();
  });
});
