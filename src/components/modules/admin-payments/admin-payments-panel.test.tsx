import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminPaymentsPanel } from './admin-payments-panel';

import { DansshipAPI } from '@core/api';
import i18n from '@core/i18n';

let canInvoice = true;

vi.mock('@contexts', async importOriginal => ({
  ...(await importOriginal<object>()),
  usePermissions: () => canInvoice,
}));

function ok<T>(data: T) {
  return { ok: true as const, data, status: 200, error: null } as never;
}

const billing = {
  payment_intent_id: 'pay-1',
  user_id: 'user-1',
  full_name: 'Ana López',
  concept: 'Libre x4',
  billing_status: 'pending',
  exclusion_kind: null,
  default_buyer: { name: 'Ana López', document_type: 'CC', document_number: '123', email: null, address: null },
};
const item = {
  id: 'pay-1',
  user_id: 'user-1',
  person: { full_name: 'Ana López', document_type: 'CC', document_number: '123' },
  effective_at: '2026-10-01T03:00:00Z',
  purchase_type: 'plan',
  payment_method_type: 'transfer',
  status: 'approved',
  amount: 100000,
  currency: 'COP',
  billing,
};

function mockPage(...items: Array<object>) {
  return vi.spyOn(DansshipAPI.paymentsAdmin, 'getAdminPayments').mockImplementation(async (_query, page) =>
    ok({
      items,
      total: items.length,
      page,
      page_size: 20,
      summary: { review_count: 2, review_amount: 10, pending_invoice_count: 3, pending_invoice_amount: 300000 },
    }),
  );
}

const show = () =>
  render(
    <MemoryRouter>
      <AdminPaymentsPanel />
    </MemoryRouter>,
  );

async function openDetail() {
  fireEvent.click((await screen.findAllByRole('button', { name: 'Ver' }))[0]);

  return screen.findByRole('dialog');
}

describe('AdminPaymentsPanel', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    canInvoice = true;
    vi.spyOn(DansshipAPI.paymentsAdmin, 'getAdminPaymentDetail').mockResolvedValue(ok(item));
  });
  afterEach(cleanup);

  it('shows the payment with its invoicing state, totals and Bogotá day', async () => {
    mockPage(item);
    show();

    expect(await screen.findByText('3 pagos')).toBeTruthy();
    expect(screen.getByText('2 pagos')).toBeTruthy();
    expect(screen.getAllByText(/30 sep/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Por facturar').length).toBeGreaterThan(1);
  });

  it('hides everything about invoices without the permission', async () => {
    canInvoice = false;
    mockPage(item);
    show();

    expect((await screen.findAllByText('Ana López')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Por facturar')).toBeNull();
    await openDetail();
    expect(screen.queryByRole('button', { name: 'Registrar factura' })).toBeNull();
  });

  it('shows invoicing on a payment opened from the email link', async () => {
    const id = '00000000-0000-4000-8000-000000000001';

    mockPage();
    render(
      <MemoryRouter initialEntries={[`/admin/payments?payment=${id}`]}>
        <AdminPaymentsPanel />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('button', { name: 'Registrar factura' })).toBeTruthy();
  });

  it('excludes a payment from its detail with a reason', async () => {
    const list = mockPage(item);
    const exclude = vi.spyOn(DansshipAPI.electronicInvoicesAdmin, 'excludePayment').mockResolvedValue(ok({}));

    show();
    await openDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'No facturar' }));
    fireEvent.change(await screen.findByLabelText('Motivo'), { target: { value: 'Prueba' } });
    fireEvent.submit(screen.getByLabelText('Motivo').closest('form')!);

    await waitFor(() => expect(exclude).toHaveBeenCalledWith('pay-1', 'Prueba'));
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
  });

  it('approves a payment waiting for review', async () => {
    const pending = { ...item, status: 'pending_manual_review', billing: null };

    mockPage(pending);
    vi.spyOn(DansshipAPI.paymentsAdmin, 'getAdminPaymentDetail').mockResolvedValue(ok(pending));
    const review = vi.spyOn(DansshipAPI.paymentsAdmin, 'reviewPayment').mockResolvedValue(ok({}));

    show();
    fireEvent.click((await screen.findAllByRole('button', { name: 'Revisar' }))[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Aprobar' }));

    await waitFor(() => expect(review).toHaveBeenCalledWith('pay-1', expect.objectContaining({ action: 'approve' })));
  });

  it('lets a started card payment be checked with Bold but not approved by hand', async () => {
    const started = {
      ...item,
      status: 'pending',
      payment_method_type: 'card',
      gateway_provider: 'bold',
      billing: null,
    };

    mockPage(started);
    vi.spyOn(DansshipAPI.paymentsAdmin, 'getAdminPaymentDetail').mockResolvedValue(ok(started));
    const sync = vi
      .spyOn(DansshipAPI.paymentsAdmin, 'syncBoldPayment')
      .mockResolvedValue(ok({ outcome: 'no_notifications', message: '', intent: started }));

    show();
    expect((await screen.findAllByText('Pago iniciado')).length).toBeGreaterThan(0);
    const dialog = await openDetail();
    const syncButton = await within(dialog).findByRole('button', {
      name: i18n.t('payments:admin.syncBold'),
    });

    expect(within(dialog).queryByRole('button', { name: 'Aprobar' })).toBeNull();
    fireEvent.click(syncButton);
    await waitFor(() => expect(sync).toHaveBeenCalledWith('pay-1'));
  });

  it('shows an error and no totals when the list fails', async () => {
    vi.spyOn(DansshipAPI.paymentsAdmin, 'getAdminPayments').mockResolvedValue({
      ok: false,
      data: null,
      status: 500,
      error: null,
    } as never);
    show();

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText(/0 pagos/)).toBeNull();
  });

  it('goes back when the current page became empty', async () => {
    const list = mockPage(item);

    list.mockImplementation(async (_query, page) =>
      ok({
        items: page === 1 ? [item] : [],
        total: list.mock.calls.length > 1 ? 20 : 21,
        page,
        page_size: 20,
        summary: { review_count: 0, review_amount: 0, pending_invoice_count: 0, pending_invoice_amount: 0 },
      }),
    );
    show();
    fireEvent.click(await screen.findByRole('button', { name: /siguiente/i }));

    await waitFor(() => expect(list.mock.calls.map(call => call[1])).toEqual([1, 2, 1]));
  });
});
