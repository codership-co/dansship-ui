import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RentalsPanel } from './rentals-panel';

import { DansshipAPI, DansshipAPIError } from '@core/api';
import '@core/i18n';

const access = vi.hoisted(() => ({ payments: true }));

vi.mock('@contexts', async importOriginal => ({
  ...(await importOriginal<typeof import('@contexts')>()),
  useOrPermissions: () => access.payments,
}));

const RENTAL = {
  id: 'r1',
  status: 'on_hold',
  stage: 'balance_overdue',
  person: { id: 'p1', full_name: 'Persona Prueba', email: 'prueba@example.com' },
  space: { kind: 'room', name: 'Salón Nova', room_id: 'n', space_group_id: null, items: [] },
  dates: [{ start_time: '2027-01-12T14:00:00Z', end_time: '2027-01-12T16:00:00Z', price: '70000' }],
  total_price: '70000',
  paid_amount: '35000',
  pending_amount: '35000',
  currency: 'COP',
  payment_option: 'fifty_fifty',
  balance_term: 'last_date',
  balance_due_date: '2027-01-12',
  can_edit_total: false,
  can_register_cash: true,
  cancellation_reason: null,
  payments: [
    {
      id: 'deposit',
      phase: 'deposit',
      status: 'approved',
      payment_method_type: 'transfer',
      amount: '35000',
      wallet_amount_applied: '0',
      has_proof: true,
      expires_at: null,
    },
    {
      id: 'balance',
      phase: 'balance',
      status: 'pending_manual_review',
      payment_method_type: 'transfer',
      amount: '35000',
      wallet_amount_applied: '0',
      has_proof: false,
      expires_at: null,
    },
  ],
};
const ok = (data: unknown) => ({ ok: true, data, error: null, status: 200 }) as never;
const failure = (error_code: string) =>
  ({ ok: false, data: null, error: new DansshipAPIError({ error_code } as never, 409), status: 409 }) as never;
const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;

describe('RentalsPanel', () => {
  beforeEach(async () => {
    access.payments = true;
    vi.spyOn(DansshipAPI.studioRentalAdmin, 'getRentals').mockResolvedValue(
      ok({ items: [RENTAL], total: 1, page: 1, page_size: 20 }),
    );
    render(<RentalsPanel />, { wrapper: MemoryRouter });
    fireEvent.click(await screen.findByRole('button', { name: /Ver detalle de Salón Nova/ }));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('warns about overdue balances', () => {
    expect(screen.getByText(/Persona Prueba no ha pagado el saldo/)).toBeTruthy();
    expect(screen.getByText('El saldo venció')).toBeTruthy();
  });

  it('registers in cash the payment on screen', async () => {
    const register = vi.spyOn(DansshipAPI.studioRentalAdmin, 'registerCash').mockResolvedValue(ok(RENTAL));

    fireEvent.click(button('Registrar pago en efectivo'));
    fireEvent.click(button('Registrar pago'));

    await waitFor(() => expect(register).toHaveBeenCalledWith('r1', 'balance'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('explains a lost schedule and does not let register again', async () => {
    vi.spyOn(DansshipAPI.studioRentalAdmin, 'registerCash').mockResolvedValue(
      failure('STUDIO_RENTAL_PAYMENT_CONFLICT'),
    );

    fireEvent.click(button('Registrar pago en efectivo'));
    fireEvent.click(button('Registrar pago'));

    await screen.findByText(/Devuelve el efectivo/);
    expect(button('Registrar pago').disabled).toBe(true);
  });

  it('never registers again after a lost answer', async () => {
    const register = vi
      .spyOn(DansshipAPI.studioRentalAdmin, 'registerCash')
      .mockResolvedValue({ ok: false, data: null, error: new Error('network'), status: 0 } as never);
    const reads = vi.mocked(DansshipAPI.studioRentalAdmin.getRentals).mock.calls.length;

    fireEvent.click(button('Registrar pago en efectivo'));
    fireEvent.click(button('Registrar pago'));

    await screen.findByText(/No supimos si el pago quedó registrado/);
    expect(button('Registrar pago').disabled).toBe(true);
    expect(register).toHaveBeenCalledTimes(1);
    expect(vi.mocked(DansshipAPI.studioRentalAdmin.getRentals).mock.calls.length).toBeGreaterThan(reads);
  });

  it('asks why before cancelling and says the refund is apart', async () => {
    const cancel = vi.spyOn(DansshipAPI.studioRentalAdmin, 'cancelRental').mockResolvedValue(ok(RENTAL));

    fireEvent.click(button('Cancelar renta'));
    expect(screen.getByText(/la devolución se hace aparte/)).toBeTruthy();
    expect(button('Cancelar renta').disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'El salón está en obra' } });
    fireEvent.click(button('Cancelar renta'));

    await waitFor(() => expect(cancel).toHaveBeenCalledWith('r1', 'El salón está en obra'));
  });
});

describe('RentalsPanel list', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('sends a receipt in review to Validar pagos, without cash or cancel', async () => {
    access.payments = true;
    vi.spyOn(DansshipAPI.studioRentalAdmin, 'getRentals').mockResolvedValue(
      ok({
        items: [{ ...RENTAL, stage: 'payment_review', can_register_cash: false }],
        total: 1,
        page: 1,
        page_size: 20,
      }),
    );
    render(<RentalsPanel />, { wrapper: MemoryRouter });
    fireEvent.click(await screen.findByRole('button', { name: /Ver detalle de Salón Nova/ }));

    expect(button('Ir a Validar pagos')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancelar renta' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Registrar pago en efectivo' })).toBeNull();
  });

  it('goes back when the last page runs out of rentals', async () => {
    let total = 21;
    const read = vi
      .spyOn(DansshipAPI.studioRentalAdmin, 'getRentals')
      .mockImplementation(async ({ page = 1 }) =>
        ok({ items: page === 1 || total > 20 ? [RENTAL] : [], total, page, page_size: 20 }),
      );
    vi.spyOn(DansshipAPI.studioRentalAdmin, 'cancelRental').mockImplementation(async () => {
      total = 20;

      return ok(RENTAL);
    });
    render(<RentalsPanel />, { wrapper: MemoryRouter });
    await screen.findByText('21 rentas');
    fireEvent.click(screen.getByRole('button', { name: /siguiente/i }));
    await waitFor(() => expect(read).toHaveBeenCalledWith(expect.objectContaining({ page: 2 })));
    fireEvent.click(await screen.findByRole('button', { name: /Ver detalle de Salón Nova/ }));
    fireEvent.click(button('Cancelar renta'));
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Prueba' } });
    fireEvent.click(button('Cancelar renta'));

    await screen.findByText('20 rentas');
    expect(await screen.findByRole('button', { name: /Ver detalle de Salón Nova/ })).toBeTruthy();
  });
});

describe('RentalsPanel without payments permission', () => {
  it('has no cash button', async () => {
    access.payments = false;
    vi.spyOn(DansshipAPI.studioRentalAdmin, 'getRentals').mockResolvedValue(
      ok({ items: [RENTAL], total: 1, page: 1, page_size: 20 }),
    );
    render(<RentalsPanel />, { wrapper: MemoryRouter });
    fireEvent.click(await screen.findByRole('button', { name: /Ver detalle de Salón Nova/ }));

    expect(button('Editar renta')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Registrar pago en efectivo' })).toBeNull();
    cleanup();
  });
});
