import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EventRefundsPanel } from './event-refunds-panel';
import { EventWorkspace } from './event-workspace';
import { EventosList } from './eventos-list';

import {
  DansshipAPI,
  type AdminEventListItem,
  type EventAdmin,
  type EventCancelPreview,
  type EventRefundRow,
} from '@core/api';
import '@core/i18n';
import { PERMISSION } from '@core/permissions';

let permissions = new Set<string>(Object.values(PERMISSION));

vi.mock('./event-info-form', () => ({ EventInfoForm: () => <input aria-label='Nombre' /> }));
vi.mock('./participant-types-panel', () => ({ ParticipantTypesPanel: () => null }));
vi.mock('./participation-people-table', () => ({ ParticipationPeopleTable: () => null }));
vi.mock('./participation-summary', () => ({ ParticipationSummaryPanel: () => null }));
vi.mock('@contexts', async importOriginal => ({
  ...(await importOriginal<typeof import('@contexts')>()),
  useOrPermissions: (wanted: Array<string>) => wanted.some(item => permissions.has(item)),
}));

const ok = <T,>(data: T) => ({ ok: true, data, status: 200, error: null }) as never;

const event = {
  id: 'event-1',
  name: 'Taller de tacones',
  slug: 'taller',
  type_label: 'Taller',
  starts_at: '2099-12-18T23:00:00Z',
  status: 'published',
  phase: 'published',
  can_unpublish: true,
  configuration_model: 'participant_types',
} as EventAdmin;

const cancelledEvent = {
  ...event,
  status: 'cancelled',
  phase: 'cancelled',
  cancellation: {
    cancelled_at: '2026-12-02T15:00:00Z',
    cancelled_by_name: 'Juliana',
    cause: 'academy',
    reason: 'Falló el salón',
    message: null,
    paid_total: '240000',
    unpaid_balance: '0',
  },
} as EventAdmin;

const preview: EventCancelPreview = {
  can_cancel: true,
  blocked_by: null,
  asks_cause: false,
  people: 5,
  approved: { count: 4, amount: '240000' },
  in_review: { count: 1, amount: '60000' },
  without_proof: { count: 0, amount: '0' },
  booked_by: [],
  unpaid_balance: '0',
};

const row: EventRefundRow = {
  signup_id: 'signup-1',
  person_name: 'Camila Torres',
  email: 'camila@example.com',
  participant_type_name: 'General',
  cash_amount: '40000',
  wallet_amount: '20000',
  total: '60000',
  status: 'due',
  payment_intent_id: null,
  refund_method: null,
  refunded_at: null,
  refunded_by_name: null,
  wallet_available: true,
  wallet_unavailable_reason: null,
};

function renderWorkspace(value: EventAdmin) {
  return render(
    <MemoryRouter>
      <EventWorkspace event={value} />
    </MemoryRouter>,
  );
}

async function openCancel(data: EventCancelPreview) {
  vi.spyOn(DansshipAPI.eventosAdmin, 'getCancelPreview').mockResolvedValue(ok(data));
  renderWorkspace(event);
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar evento' }));
  await screen.findByRole('dialog');
}

const confirmButton = () => screen.getAllByRole('button', { name: 'Cancelar evento' }).at(-1) as HTMLElement;

beforeEach(() => {
  permissions = new Set<string>(Object.values(PERMISSION));
  vi.spyOn(toast, 'success');
  vi.spyOn(toast, 'error');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('cancel an event', () => {
  it('needs the reason and the confirmation, then shows it cancelled', async () => {
    await openCancel(preview);
    vi.spyOn(DansshipAPI.eventosAdmin, 'listRefunds').mockResolvedValue(
      ok({ rows: [], due_count: 0, in_review_count: 0, refunded_count: 0 }),
    );
    const cancel = vi.spyOn(DansshipAPI.eventosAdmin, 'cancelEvent').mockResolvedValue(ok(cancelledEvent));

    expect(await screen.findByText(/4 · \$\s?240\.000/)).toBeVisible();
    expect(confirmButton()).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Motivo interno/), { target: { value: ' Falló el salón ' } });
    expect(confirmButton()).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(confirmButton());

    await waitFor(() => expect(cancel).toHaveBeenCalledWith('event-1', { reason: 'Falló el salón', message: null }));
    expect(await screen.findByText('Cancelado')).toBeVisible();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancelar evento' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Duplicar' })).toBeVisible();
    expect(screen.getByLabelText('Nombre')).toBeDisabled();
    expect(toast.success).toHaveBeenCalledWith('Evento cancelado. Se avisó por correo.');
  });

  it('a private event asks who caused it', async () => {
    await openCancel({ ...preview, asks_cause: true, booked_by: ['Laura'], unpaid_balance: '532000' });
    const cancel = vi.spyOn(DansshipAPI.eventosAdmin, 'cancelEvent').mockResolvedValue(ok(event));

    fireEvent.change(await screen.findByLabelText(/Motivo interno/), { target: { value: 'No pagó' } });
    fireEvent.click(screen.getByRole('checkbox'));
    expect(confirmButton()).toBeDisabled();
    fireEvent.click(screen.getByRole('radio', { name: /Quien reservó/ }));
    expect(screen.getByText(/el anticipo de .* no se devuelve/)).toBeVisible();
    fireEvent.click(confirmButton());

    await waitFor(() =>
      expect(cancel).toHaveBeenCalledWith('event-1', { reason: 'No pagó', message: null, cause: 'customer' }),
    );
  });

  it('explains why it cannot be cancelled', async () => {
    await openCancel({ ...preview, can_cancel: false, blocked_by: 'EVENT_CANCEL_NOT_DATED' });

    expect(await screen.findByText(/no tiene fechas/)).toBeVisible();
    expect(screen.queryByLabelText(/Motivo interno/)).toBeNull();
  });

  it('is only for who may cancel', () => {
    permissions.delete(PERMISSION.EVENT_CANCEL);
    renderWorkspace(event);

    expect(screen.queryByRole('button', { name: 'Cancelar evento' })).toBeNull();
  });
});

describe('phases in the event page', () => {
  it('cannot go back to draft with people enrolled', () => {
    renderWorkspace({ ...event, can_unpublish: false });

    expect(screen.getByRole('switch')).toBeDisabled();
    expect(screen.getByText(/No puedes pasarlo a Borrador/)).toBeVisible();
  });

  it('finished: no switch, still cancellable', () => {
    renderWorkspace({ ...event, phase: 'finished' });

    expect(screen.getByText('Finalizado')).toBeVisible();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByRole('button', { name: 'Cancelar evento' })).toBeVisible();
  });

  it('cancelled by who booked: the deposit is not returned', () => {
    vi.spyOn(DansshipAPI.eventosAdmin, 'listRefunds').mockResolvedValue(
      ok({ rows: [], due_count: 0, in_review_count: 0, refunded_count: 0 }),
    );
    renderWorkspace({
      ...cancelledEvent,
      cancellation: { ...cancelledEvent.cancellation!, cause: 'customer', unpaid_balance: '100' },
    });

    expect(screen.getByText(/Causa: quien reservó/)).toHaveTextContent(/El anticipo de .* no se devuelve/);
  });
});

describe('refunds of a cancelled event', () => {
  function renderPanel(rows: Array<EventRefundRow>) {
    const list = vi.spyOn(DansshipAPI.eventosAdmin, 'listRefunds').mockResolvedValue(
      ok({
        rows,
        due_count: rows.filter(item => item.status === 'due').length,
        in_review_count: 0,
        refunded_count: rows.filter(item => item.status === 'refunded').length,
      }),
    );

    render(<EventRefundsPanel eventId='event-1' />);

    return list;
  }

  it('returns to the wallet only when the person accepted', async () => {
    renderPanel([row]);
    const refund = vi.spyOn(DansshipAPI.participationAdmin, 'refundToWallet').mockResolvedValue(ok({}));

    fireEvent.click(await screen.findByRole('button', { name: 'Devolver' }));
    expect(screen.getByRole('button', { name: 'Devolver a la billetera' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Devolver a la billetera' }));

    await waitFor(() => expect(refund).toHaveBeenCalledWith('signup-1'));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Devuelto a la billetera.'));
  });

  it('a collaboration is only marked', async () => {
    renderPanel([{ ...row, wallet_available: false, wallet_unavailable_reason: 'collaboration' }]);
    const mark = vi.spyOn(DansshipAPI.participationAdmin, 'setRefundedOutside').mockResolvedValue(ok({}));

    fireEvent.click(await screen.findByRole('button', { name: 'Devolver' }));
    expect(screen.queryByRole('radio', { name: /A su billetera/ })).toBeNull();
    expect(screen.getByText(/devuelve quien recibió el dinero/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como devuelto' }));

    await waitFor(() => expect(mark).toHaveBeenCalledWith('signup-1', true));
  });

  it('filters, and only what was returned outside can be unmarked', async () => {
    renderPanel([
      row,
      { ...row, signup_id: 'signup-2', person_name: 'Sofía', status: 'refunded', refund_method: 'outside' },
      { ...row, signup_id: 'signup-3', person_name: 'Ana', status: 'refunded', refund_method: 'wallet' },
    ]);
    const mark = vi.spyOn(DansshipAPI.participationAdmin, 'setRefundedOutside').mockResolvedValue(ok({}));

    fireEvent.click(await screen.findByRole('button', { name: 'Devueltos · 2' }));
    expect(screen.queryByText('Camila Torres')).toBeNull();
    expect(screen.getByText('Devuelto a la billetera')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Desmarcar' }));

    await waitFor(() => expect(mark).toHaveBeenCalledWith('signup-2', false));
  });

  it('says why a refund failed', async () => {
    renderPanel([row]);
    vi.spyOn(DansshipAPI.participationAdmin, 'setRefundedOutside').mockResolvedValue({
      ok: false,
      data: null,
      status: 409,
      error: null,
    } as never);

    fireEvent.click(await screen.findByRole('button', { name: 'Devolver' }));
    fireEvent.click(screen.getByRole('radio', { name: /Por fuera/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como devuelto' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('No pudimos registrar la devolución.'));
    expect(screen.getByRole('dialog')).toBeVisible();
  });
});

describe('EventosList', () => {
  const item = {
    kind: 'event',
    id: 'event-1',
    name: 'Taller',
    slug: 'taller',
    date_label: null,
    starts_at: null,
    status: 'published',
    phase: 'published',
    type: 'configured',
    type_label: 'Taller',
    holding_registrations: 1,
    capacity: 10,
  } as AdminEventListItem;

  it('uses icons, opens closed events to view, and duplicates configured ones', async () => {
    const duplicate = vi.spyOn(DansshipAPI.eventosAdmin, 'duplicate').mockResolvedValue(ok({ id: 'copy' }));

    render(
      <MemoryRouter>
        <EventosList
          items={[item, { ...item, id: 'event-2', name: 'Pole Flow Duo', phase: 'cancelled', type: 'taller' }]}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: 'Editar: Taller' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ver: Pole Flow Duo' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Duplicar: Pole Flow Duo' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Duplicar: Taller' }));
    await waitFor(() => expect(duplicate).toHaveBeenCalledWith('event-1'));
  });
});
