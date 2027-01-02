import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AccountDeletions } from './account-deletions';

import { type AccountDeletionCase, DansshipAPI, DansshipAPIError } from '@core/api';
import '@core/i18n';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const ok = (data: unknown) => ({ ok: true, data }) as never;
const api = DansshipAPI.accountDeletionAdmin;
const base: AccountDeletionCase = {
  id: 'c1',
  status: 'pending_matters',
  full_name: 'Lucía Peña',
  email: 'lucia@example.com',
  phone: '+57 3005550102',
  requested_at: '2027-01-02T03:00:00Z',
  due_on: '2027-01-25',
  is_overdue: false,
  matters: [{ code: 'event_installments', count: 1, amount: '45000.00', ends_on: null }],
  initial_matters: [
    { code: 'event_installments', count: 1, amount: '45000.00', ends_on: null },
    { code: 'upcoming_event', count: 1, amount: null, ends_on: '2027-01-10' },
  ],
  completed_at: null,
  resolved_by_name: null,
  resolution_note: null,
};
const report = (items: Array<AccountDeletionCase>, total = items.length) =>
  ok({ deleted_in_period: 6, open_count: 1, overdue_count: 0, resolution_business_days: 15, items, total });

async function openCase(changes: Partial<AccountDeletionCase> = {}) {
  vi.spyOn(api, 'getReport').mockResolvedValue(report([{ ...base, ...changes }]));
  render(<AccountDeletions />);
  fireEvent.click(await screen.findByRole('button', { name: 'Resolver el caso de Lucía Peña' }));

  return within(await screen.findByRole('dialog'));
}

describe('AccountDeletions', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows the figures and the open cases', async () => {
    vi.spyOn(api, 'getReport').mockResolvedValue(report([{ ...base, is_overdue: true }]));
    render(<AccountDeletions />);

    expect(await screen.findByText('Cuota de evento: $45.000')).toBeInTheDocument();
    expect(screen.getByText('Más de 15 días hábiles')).toBeInTheDocument();
    // 10 pm of the 1st in Bogota.
    expect(screen.getByText('Solicitó el 1 de enero de 2027')).toBeInTheDocument();
    expect(screen.getByText('Venció el 25 de enero de 2027')).toBeInTheDocument();
    expect(api.getReport).toHaveBeenCalledWith(expect.objectContaining({ is_resolved: false, offset: 0 }));
  });

  it('closes a case once everything is confirmed and there is a note', async () => {
    const resolve = vi.spyOn(api, 'resolve').mockResolvedValue(ok(base));
    const dialog = await openCase();
    const save = dialog.getByRole('button', { name: 'Marcar como resuelto' });

    expect(dialog.getByText('Ya se resolvió: Evento por ocurrir.')).toBeInTheDocument();
    fireEvent.change(dialog.getByLabelText('Nota'), { target: { value: ' Pagó en efectivo ' } });
    expect(save).toBeDisabled();
    fireEvent.click(dialog.getByRole('checkbox'));
    fireEvent.click(save);

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(resolve).toHaveBeenCalledWith('c1', {
      note: 'Pagó en efectivo',
      confirmed_matters: ['event_installments'],
    });
    expect(api.getReport).toHaveBeenCalledTimes(2);
  });

  it('does not let confirm by hand what the system checks', async () => {
    const dialog = await openCase({ matters: [{ code: 'event_refund', count: 1, amount: '60000.00', ends_on: null }] });

    expect(dialog.queryByRole('checkbox')).not.toBeInTheDocument();
    fireEvent.change(dialog.getByLabelText('Nota'), { target: { value: 'Listo' } });
    expect(dialog.getByRole('button', { name: 'Marcar como resuelto' })).toBeDisabled();
  });

  it('keeps the case open and explains a refusal', async () => {
    vi.spyOn(api, 'resolve').mockResolvedValue({
      ok: false,
      error: new DansshipAPIError({ error_code: 'ACCOUNT_DELETION_STILL_PENDING' } as never, 409, 'x'),
    } as never);
    const dialog = await openCase({ matters: [] });
    fireEvent.change(dialog.getByLabelText('Nota'), { target: { value: 'Listo' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Marcar como resuelto' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent('Todavía hay algo pendiente');
  });

  it('lists the resolved cases without a form', async () => {
    const load = vi.spyOn(api, 'getReport').mockResolvedValue(report([]));
    render(<AccountDeletions />);
    await screen.findByText('No hay cuentas por resolver.');
    load.mockResolvedValue(
      report([
        {
          ...base,
          status: 'completed',
          full_name: 'Cuenta eliminada',
          email: null,
          phone: null,
          completed_at: '2027-01-08T15:00:00Z',
          resolved_by_name: 'Valentina R.',
          resolution_note: 'Pagó en efectivo',
        },
      ]),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Resueltos' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Ver el caso de Cuenta eliminada' }));

    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('Lo resolvió Valentina R.')).toBeInTheDocument();
    expect(dialog.queryByLabelText('Nota')).not.toBeInTheDocument();
  });
});
