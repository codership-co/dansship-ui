import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { InvoicesPanel } from './invoices-panel';

import { DansshipAPI } from '@core/api';
import '@core/i18n';

const api = DansshipAPI.electronicInvoicesAdmin;

function ok<T>(data: T) {
  return { ok: true as const, data, status: 200, error: null } as never;
}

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
