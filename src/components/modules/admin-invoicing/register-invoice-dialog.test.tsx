import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RegisterInvoiceDialog } from './register-invoice-dialog';

import { DansshipAPI, type BillablePayment } from '@core/api';
import '@core/i18n';

function payment(overrides: Partial<BillablePayment> = {}): BillablePayment {
  return {
    payment_intent_id: 'pay-1',
    user_id: 'user-1',
    full_name: 'Ana López',
    email: 'ana@example.com',
    document_type: 'CC',
    document_number: '123',
    is_minor: false,
    default_buyer: {
      name: 'Ana López',
      document_type: 'CC',
      document_number: '123',
      email: 'ana@example.com',
      address: null,
    },
    paid_at: '2026-09-10T15:00:00Z',
    purchase_type: 'plan',
    concept: 'Libre x4',
    payment_method: 'transfer',
    amount: 100000,
    wallet_amount: 0,
    billing_status: 'pending',
    refunded_outside: false,
    exclusion_kind: null,
    exclusion_reason: null,
    invoice_id: null,
    invoice_number: null,
    ...overrides,
  };
}

const second = payment({ payment_intent_id: 'pay-2', concept: 'Baile x8', amount: 50000 });

function ok<T>(data: T) {
  return { ok: true as const, data, status: 200, error: null };
}

async function open(item = payment()) {
  vi.spyOn(DansshipAPI.electronicInvoicesAdmin, 'listPayments').mockResolvedValue(
    ok({ items: [item, second], total: 2, page: 1, page_size: 100, summary: {} }) as never,
  );
  const create = vi.spyOn(DansshipAPI.electronicInvoicesAdmin, 'createInvoice').mockResolvedValue(ok({}) as never);
  const onSaved = vi.fn();

  render(<RegisterInvoiceDialog payment={item} onClose={vi.fn()} onSaved={onSaved} />);
  await screen.findByText('Baile x8');

  return { create, onSaved };
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const saveButton = () => screen.getByRole('button', { name: 'Registrar' }) as HTMLButtonElement;

describe('RegisterInvoiceDialog', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    // jsdom has no ResizeObserver; the checkbox needs it.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });
  afterEach(cleanup);

  it('sends the selected payments with the payer data', async () => {
    const { create, onSaved } = await open();

    expect(saveButton().disabled).toBe(true);
    type('Número de factura', 'FE-1');
    fireEvent.click(screen.getByLabelText(/Baile x8/));
    fireEvent.click(saveButton());

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const payload = create.mock.calls[0][0];

    expect(payload.lines.map(line => line.payment_intent_id)).toEqual(['pay-1', 'pay-2']);
    expect(payload.lines[0].adjustment_note).toBeNull();
    expect(payload.buyer.document_number).toBe('123');
  });

  it('asks for a note when the value changes', async () => {
    const { create, onSaved } = await open();

    type('Número de factura', 'FE-1');
    type('Valor facturado', '120000');
    expect(saveButton().disabled).toBe(true);
    type('¿Por qué cambió el valor?', 'Pagó de más');
    fireEvent.click(saveButton());

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(create.mock.calls[0][0].lines[0]).toMatchObject({ amount: '120000', adjustment_note: 'Pagó de más' });
  });

  it('prefills the configured buyer of a minor and lets it be edited', async () => {
    const { create, onSaved } = await open(
      payment({
        is_minor: true,
        default_buyer: {
          name: 'Clientes Menores',
          document_type: 'NIT',
          document_number: '222222222',
          email: 'empresa@example.com',
          address: 'Calle 1',
        },
      }),
    );

    expect(screen.getByRole('status').textContent).toContain('menor de edad');
    type('Número de factura', 'FE-1');
    type('Nombre', 'Adulta');
    fireEvent.click(saveButton());

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(create.mock.calls[0][0].buyer).toEqual({
      name: 'Adulta',
      document_type: 'NIT',
      document_number: '222222222',
      email: 'empresa@example.com',
      address: 'Calle 1',
    });
  });

  it('stays open when the API rejects the invoice', async () => {
    const { create, onSaved } = await open();

    create.mockResolvedValue({ ok: false, data: null, status: 409, error: new Error('x') } as never);
    type('Número de factura', 'FE-1');
    fireEvent.click(saveButton());

    await waitFor(() => expect(saveButton().disabled).toBe(false));
    expect(create).toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
