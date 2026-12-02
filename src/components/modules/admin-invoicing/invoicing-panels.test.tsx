import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { InvoicesPanel } from './invoices-panel';
import { InvoicingPaymentsPanel } from './payments-panel';

import { DansshipAPI } from '@core/api';
import '@core/i18n';

const api = DansshipAPI.electronicInvoicesAdmin;

function ok<T>(data: T) {
  return { ok: true as const, data, status: 200, error: null } as never;
}

const base = {
  user_id: 'user-1',
  full_name: 'Ana López',
  document_type: 'CC',
  document_number: '123',
  paid_at: '2026-10-01T03:00:00Z',
  purchase_type: 'plan',
  concept: 'Libre x4',
  amount: 100000,
  refunded_outside: false,
  exclusion_kind: null,
  exclusion_reason: null,
  invoice_number: null,
};

function mockPayments(...items: Array<object>) {
  return vi.spyOn(api, 'listPayments').mockResolvedValue(
    ok({
      items: items.map((item, index) => ({ ...base, payment_intent_id: `pay-${index}`, ...item })),
      total: items.length,
      page: 1,
      page_size: 20,
      summary: { pending_count: 3, pending_amount: 300000 },
    }),
  );
}

describe('InvoicingPaymentsPanel', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(cleanup);

  it('starts with pending payments and shows the totals and Bogotá day', async () => {
    const list = mockPayments({ billing_status: 'pending' });

    render(<InvoicingPaymentsPanel />);

    expect(await screen.findByText('3 pagos')).toBeTruthy();
    expect(list.mock.calls[0][0].status).toBe('pending');
    expect(screen.getAllByText(/30 sep/i).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'Registrar factura' }).length).toBeGreaterThan(0);
  });

  it('offers no action on invoiced payments or on rule exclusions', async () => {
    mockPayments(
      { billing_status: 'invoiced', invoice_number: 'FE-1' },
      { billing_status: 'excluded', exclusion_kind: 'collaboration' },
    );

    render(<InvoicingPaymentsPanel />);

    expect((await screen.findAllByText('FE-1')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Taller en colaboración').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Registrar factura' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Volver a «Por facturar»' })).toBeNull();
  });

  it('excludes a payment only with a reason', async () => {
    mockPayments({ billing_status: 'pending' });
    const exclude = vi.spyOn(api, 'excludePayment').mockResolvedValue(ok({}));

    render(<InvoicingPaymentsPanel />);
    fireEvent.click((await screen.findAllByRole('button', { name: 'No facturar' }))[0]);

    const dialog = await screen.findByRole('dialog');
    const confirm = [...dialog.querySelectorAll('button')].find(
      button => button.textContent === 'No facturar',
    ) as HTMLButtonElement;

    expect(confirm.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Prueba' } });
    fireEvent.click(confirm);

    await waitFor(() => expect(exclude).toHaveBeenCalledWith('pay-0', 'Prueba'));
  });

  it('shows an error when the list fails', async () => {
    vi.spyOn(api, 'listPayments').mockResolvedValue({ ok: false, data: null, status: 500, error: null } as never);

    render(<InvoicingPaymentsPanel />);

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText(/0 pagos/)).toBeNull();
  });

  it('goes back when the current page became empty', async () => {
    let remaining = 21;
    const list = vi.spyOn(api, 'listPayments').mockImplementation(async (_query, page) => {
      const items =
        page === 1 || remaining > 20 ? [{ ...base, payment_intent_id: `p${page}`, billing_status: 'pending' }] : [];

      return ok({
        items,
        total: remaining,
        page,
        page_size: 20,
        summary: { pending_count: remaining, pending_amount: 1 },
      });
    });

    vi.spyOn(api, 'excludePayment').mockImplementation(async () => {
      remaining = 20;

      return ok({});
    });

    render(<InvoicingPaymentsPanel />);
    await screen.findByText('21 pagos');
    fireEvent.click(screen.getByRole('button', { name: /siguiente/i }));
    await waitFor(() => expect(list.mock.calls.at(-1)?.[1]).toBe(2));
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'No facturar' }).length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByRole('button', { name: 'No facturar' })[0]);
    fireEvent.change(await screen.findByLabelText('Motivo'), { target: { value: 'x' } });
    fireEvent.submit(screen.getByLabelText('Motivo').closest('form')!);

    await waitFor(() => expect(list.mock.calls.at(-1)?.[1]).toBe(1));
    expect(await screen.findByText('20 pagos')).toBeTruthy();
  });
});

describe('InvoicesPanel', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(cleanup);

  it('voids an issued invoice with its credit note', async () => {
    const invoice = {
      id: 'inv-1',
      number: 'FE-1',
      issued_on: '2026-09-11',
      total: 100000,
      buyer_name: 'Ana López',
      buyer_document_type: 'CC',
      buyer_document_number: '123',
      status: 'issued',
      payments_count: 1,
    };

    vi.spyOn(api, 'listInvoices').mockResolvedValue(
      ok({
        items: [invoice, { ...invoice, id: 'inv-2', number: 'FE-2', status: 'voided' }],
        total: 2,
        page: 1,
        page_size: 20,
      }),
    );
    const voidInvoice = vi.spyOn(api, 'voidInvoice').mockResolvedValue(ok({}));

    render(<InvoicesPanel />);

    // Only the issued one can be voided.
    const buttons = await screen.findAllByRole('button', { name: 'Anular' });

    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    fireEvent.change(screen.getByLabelText('Número de la nota crédito'), { target: { value: 'NC-1' } });
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Error' } });
    fireEvent.click(screen.getByRole('button', { name: 'Anular factura' }));

    await waitFor(() =>
      expect(voidInvoice).toHaveBeenCalledWith('inv-1', { reason: 'Error', credit_note_number: 'NC-1' }),
    );
  });
});
