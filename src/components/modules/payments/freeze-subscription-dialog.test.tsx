import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { FreezeSubscriptionDialog } from './freeze-subscription-dialog';

import {
  DansshipAPI,
  DansshipAPIError,
  type ActiveSubscription,
  type DansshipResponseError,
  type SubscriptionFreezePreview,
} from '@core/api';
import '@core/i18n';

// Today: Saturday 12 December 2026, 10:00 a. m. in Bogotá.
const NOW = new Date('2026-12-12T15:00:00Z');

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

const scheduledSubscription: ActiveSubscription = {
  ...subscription,
  can_freeze: false,
  scheduled_freeze: { start_date: '2026-12-15', last_day: '2026-12-19', return_date: '2026-12-20', days: 5 },
};

const okPreview: SubscriptionFreezePreview = {
  days: 10,
  days_max: 15,
  freezes_remaining: 1,
  start_date: '2026-12-12',
  last_day: '2026-12-21',
  return_date: '2026-12-22',
  scheduled: false,
  starts_at: '2026-12-12T05:00:00Z',
  return_at: '2026-12-22T05:00:00Z',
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
      // Tuesday 15 December, 6:00 p. m. in Bogotá: three days after the first frozen day.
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

async function acceptTermsAndConfirm(name: string) {
  const confirm = screen.getByRole('button', { name });

  // The API's expected expiration shows once the preview arrives.
  await waitFor(() => expect(screen.getByText('30 de diciembre')).toBeInTheDocument());
  expect(confirm).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  await waitFor(() => expect(confirm).toBeEnabled());
  fireEvent.click(confirm);
}

describe('FreezeSubscriptionDialog', () => {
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
  });

  it('freezes from today once the terms are accepted', async () => {
    const preview = vi.spyOn(DansshipAPI.subscriptions, 'previewFreeze').mockResolvedValue(ok(okPreview) as never);
    const freeze = vi
      .spyOn(DansshipAPI.subscriptions, 'freeze')
      .mockResolvedValue(ok({ ...subscription, status: 'frozen' }) as never);
    const { onDone } = renderDialog();

    expect(screen.getByText('Congelar plan · Plan 12 clases')).toBeInTheDocument();
    await acceptTermsAndConfirm('Congelar plan');

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(preview).toHaveBeenCalledWith('sub-1', { days: 10, start_date: '2026-12-12' }, false);
    expect(freeze).toHaveBeenCalledWith('sub-1', { days: 10, start_date: '2026-12-12' });
    expect(screen.getByText('Tu plan quedó congelado')).toBeInTheDocument();
    expect(screen.getByText(/Vuelves el martes 22 de diciembre/)).toBeInTheDocument();
    expect(screen.queryByText(/a\. m\.|p\. m\./)).not.toBeInTheDocument();
  });

  it('schedules the freeze when the first day is later', async () => {
    const scheduledPreview = {
      ...okPreview,
      start_date: '2026-12-15',
      last_day: '2026-12-24',
      return_date: '2026-12-25',
      scheduled: true,
    };
    vi.spyOn(DansshipAPI.subscriptions, 'previewFreeze').mockImplementation(
      async (_id, payload) => ok(payload.start_date === '2026-12-15' ? scheduledPreview : okPreview) as never,
    );
    const freeze = vi.spyOn(DansshipAPI.subscriptions, 'freeze').mockResolvedValue(ok(scheduledSubscription) as never);
    const { onDone } = renderDialog();

    fireEvent.change(screen.getByLabelText('¿Desde cuándo?'), { target: { value: '2026-12-15' } });
    expect(await screen.findByText(/Hasta el 14 de diciembre puedes reservar/)).toBeInTheDocument();
    await acceptTermsAndConfirm('Programar congelamiento');

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(freeze).toHaveBeenCalledWith('sub-1', { days: 10, start_date: '2026-12-15' });
    expect(screen.getByText('Tu congelamiento quedó programado')).toBeInTheDocument();
  });

  it('lists the bookings in those days and offers fewer days', async () => {
    const preview = vi.spyOn(DansshipAPI.subscriptions, 'previewFreeze').mockResolvedValue(ok(withBooking) as never);
    renderDialog();

    expect(await screen.findByText('Tienes reservas en esos días.')).toBeInTheDocument();
    expect(screen.getByText('A nombre de Sofía')).toBeInTheDocument();
    expect(screen.getByText('Si la cancelas ahora, pierdes el crédito de esta clase.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ir a Mis reservas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Congelar plan' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Ajustar los días' }));

    await waitFor(() =>
      expect(preview).toHaveBeenLastCalledWith('sub-1', { days: 3, start_date: '2026-12-12' }, false),
    );
  });

  it('uses the admin endpoints and copy, and opens the student bookings tab', async () => {
    const studentPreview = vi.spyOn(DansshipAPI.subscriptions, 'previewFreeze');
    const adminPreview = vi
      .spyOn(DansshipAPI.subscriptionsAdmin, 'previewFreeze')
      .mockResolvedValue(ok(withBooking) as never);
    const onGoBookings = vi.fn();
    renderDialog({ audience: 'admin', personName: 'Camila', onGoBookings });

    expect(await screen.findByText('Camila tiene reservas en esos días.')).toBeInTheDocument();
    expect(screen.getByText(/Camila conoce y acepta los/)).toBeInTheDocument();
    expect(adminPreview).toHaveBeenCalledWith('sub-1', { days: 10, start_date: '2026-12-12' }, false);
    expect(studentPreview).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Ir a Reservas' }));
    expect(onGoBookings).toHaveBeenCalled();
  });

  it('explains a block that leaves nothing to choose', async () => {
    vi.spyOn(DansshipAPI.subscriptions, 'previewFreeze').mockResolvedValue(
      ok({ ...okPreview, can_confirm: false, block: 'recovery_pending' }) as never,
    );
    renderDialog();

    expect(await screen.findByText('Por ahora no puedes congelar este plan')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Congelar plan' })).not.toBeInTheDocument();
  });

  it('shows the real reason when the freeze is rejected after the preview', async () => {
    vi.spyOn(DansshipAPI.subscriptions, 'previewFreeze').mockResolvedValue(ok(okPreview) as never);
    vi.spyOn(DansshipAPI.subscriptions, 'freeze').mockResolvedValue(failure('SUBSCRIPTION_FREEZE_START_DATE') as never);
    const { onDone } = renderDialog();

    await acceptTermsAndConfirm('Congelar plan');

    expect(await screen.findByText('Elige un día entre hoy y el último día de tu plan.')).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('loads the preview again when a booking appeared after it', async () => {
    const preview = vi
      .spyOn(DansshipAPI.subscriptions, 'previewFreeze')
      .mockResolvedValueOnce(ok(okPreview) as never)
      .mockResolvedValue(ok(withBooking) as never);
    vi.spyOn(DansshipAPI.subscriptions, 'freeze').mockResolvedValue(failure('SUBSCRIPTION_FREEZE_BOOKINGS') as never);
    renderDialog();

    await acceptTermsAndConfirm('Congelar plan');

    expect(await screen.findByText('Tienes reservas en esos días.')).toBeInTheDocument();
    expect(preview.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('shows a scheduled freeze and saves new dates without asking for the terms again', async () => {
    const preview = vi.spyOn(DansshipAPI.subscriptions, 'previewFreeze').mockResolvedValue(
      ok({
        ...okPreview,
        days: 5,
        start_date: '2026-12-15',
        last_day: '2026-12-19',
        return_date: '2026-12-20',
        scheduled: true,
      }) as never,
    );
    const reschedule = vi
      .spyOn(DansshipAPI.subscriptions, 'rescheduleFreeze')
      .mockResolvedValue(ok(scheduledSubscription) as never);
    const { onDone } = renderDialog({ mode: 'scheduled', subscription: scheduledSubscription });

    expect(screen.getByText('Congelamiento programado · Plan 12 clases')).toBeInTheDocument();
    expect(screen.getByText(/no pierdes tu oportunidad de congelar/)).toBeInTheDocument();
    await waitFor(() => expect(preview).toHaveBeenCalledWith('sub-1', { days: 5, start_date: '2026-12-15' }, true));

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar fechas' }));
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Un día más' }));

    const save = screen.getByRole('button', { name: 'Guardar cambios' });

    await waitFor(() => expect(preview).toHaveBeenLastCalledWith('sub-1', { days: 6, start_date: '2026-12-15' }, true));
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(reschedule).toHaveBeenCalledWith('sub-1', { days: 6, start_date: '2026-12-15' });
    expect(screen.getByText('Cambiamos tus fechas')).toBeInTheDocument();
  });

  it('cancels a scheduled freeze after confirming', async () => {
    vi.spyOn(DansshipAPI.subscriptions, 'previewFreeze').mockResolvedValue(ok(okPreview) as never);
    const cancel = vi
      .spyOn(DansshipAPI.subscriptions, 'cancelScheduledFreeze')
      .mockResolvedValue(ok(subscription) as never);
    const { onDone } = renderDialog({ mode: 'scheduled', subscription: scheduledSubscription });

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar congelamiento' }));
    expect(screen.getByText('Tu plan sigue activo y tu oportunidad de congelar queda disponible.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar congelamiento' }));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(cancel).toHaveBeenCalledWith('sub-1');
    expect(screen.getByText('Cancelamos tu congelamiento')).toBeInTheDocument();
  });

  it('returns early, with no days added on the same day', async () => {
    vi.spyOn(DansshipAPI.subscriptions, 'previewUnfreeze').mockResolvedValue(
      ok({ recognized_days: 0, expiration_date: '2026-12-21T04:59:59Z', freezes_remaining: 0 }) as never,
    );
    const unfreeze = vi
      .spyOn(DansshipAPI.subscriptions, 'unfreeze')
      .mockResolvedValue(ok({ ...subscription, status: 'active' }) as never);
    const { onDone } = renderDialog({ mode: 'unfreeze', subscription: { ...subscription, status: 'frozen' } });

    expect(await screen.findByText('Sin cambios: congelaste hoy.')).toBeInTheDocument();
    expect(screen.getByText('Después no podrás volver a congelar este plan.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Volver ahora' }));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(unfreeze).toHaveBeenCalledWith('sub-1');
    expect(screen.getByText('¡Tu plan está activo de nuevo!')).toBeInTheDocument();
  });

  it('closes quietly when the plan already came back on its own', async () => {
    vi.spyOn(DansshipAPI.subscriptions, 'previewUnfreeze').mockResolvedValue(
      ok({ recognized_days: 2, expiration_date: '2026-12-23T04:59:59Z', freezes_remaining: 0 }) as never,
    );
    vi.spyOn(DansshipAPI.subscriptions, 'unfreeze').mockResolvedValue(failure('SUBSCRIPTION_NOT_FROZEN') as never);
    const { onDone, onClose } = renderDialog({ mode: 'unfreeze', subscription: { ...subscription, status: 'frozen' } });

    const button = await screen.findByRole('button', { name: 'Volver ahora' });

    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(onClose).toHaveBeenCalled();
  });
});
