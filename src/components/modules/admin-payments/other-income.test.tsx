import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminPaymentsPanel } from './admin-payments-panel';
import { RegisterIncomeDialog } from './register-income-dialog';

import { DansshipAPI, DansshipAPIError } from '@core/api';
import '@core/i18n';
import { PERMISSION } from '@core/permissions';

let permissions: Array<PERMISSION> = [];

vi.mock('@contexts', async importOriginal => ({
  ...(await importOriginal<object>()),
  usePermissions: ({ andPermissions = [] }: { andPermissions?: Array<PERMISSION> }) =>
    andPermissions.every(permission => permissions.includes(permission)),
  useOrPermissions: () => true,
}));

function ok<T>(data: T) {
  return { ok: true as const, data, status: 200, error: null } as never;
}

function failure(code: string) {
  const error = Object.assign(Object.create(DansshipAPIError.prototype), { body: { error_code: code } });

  return { ok: false, data: null, status: 409, error } as never;
}

const TYPES = [
  { id: 'type-1', name: 'Venta', is_invoiceable: true, is_active: true },
  { id: 'type-2', name: 'Antiguo', is_invoiceable: false, is_active: false },
];
const OPTIONS = {
  starts_on: '2027-01-01',
  today: '2027-01-20',
  bold_charges: [{ reference: 'CNPC5T9Q', received_on: '2027-01-13', amount: 150000 }],
};
const billing = {
  payment_intent_id: 'inc-1',
  user_id: null,
  full_name: 'Colegio San Mateo',
  concept: 'Clase para empresas',
  billing_status: 'pending',
  exclusion_kind: null,
  amount: 100000,
  paid_at: '2027-01-09T17:00:00Z',
  default_buyer: { name: 'Consumidor Final', document_type: 'CC', document_number: '222', email: null, address: null },
};
const income = {
  kind: 'payment',
  id: 'inc-1',
  user_id: null,
  user: null,
  person: { full_name: 'Colegio San Mateo', document_type: null, document_number: null },
  effective_at: '2027-01-09T17:00:00Z',
  purchase_type: 'other_income',
  payment_method_type: 'transfer',
  status: 'approved',
  amount: 100000,
  currency: 'COP',
  proof_url: null,
  billing,
  other_income: {
    income_type_name: 'Venta',
    description: 'Clase para empresas',
    channel: 'transfer',
    bold_reference: null,
    missing_support: true,
    registered_by: 'Admin',
    void_reason: null,
  },
};
const refund = {
  kind: 'outside_refund',
  id: 'signup-1',
  user_id: 'user-2',
  event_id: 'event-1',
  event_name: 'Taller de Heels',
  person: { full_name: 'Mariana López', document_type: null, document_number: null },
  email: 'mariana@example.com',
  amount: -60000,
  effective_at: '2027-01-12T17:00:00Z',
};

function mockPage(...items: Array<object>) {
  return vi.spyOn(DansshipAPI.paymentsAdmin, 'getAdminPayments').mockResolvedValue(
    ok({
      items,
      total: items.length,
      page: 1,
      page_size: 20,
      summary: {
        review_count: 0,
        review_amount: 0,
        pending_invoice_count: 1,
        pending_invoice_amount: 100000,
        income: 40000,
      },
    }),
  );
}

const show = () =>
  render(
    <MemoryRouter>
      <AdminPaymentsPanel />
    </MemoryRouter>,
  );

async function choose(label: string, option: RegExp | string) {
  fireEvent.keyDown(screen.getByLabelText(label), { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  vi.restoreAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  permissions = [PERMISSION.ELECTRONIC_INVOICE_MANAGE, PERMISSION.FINANCE_MANAGE];
  vi.spyOn(DansshipAPI.financeAdmin, 'getOtherIncomeOptions').mockResolvedValue(ok(OPTIONS));
  vi.spyOn(DansshipAPI.financeAdmin, 'listIncomeTypes').mockResolvedValue(ok(TYPES));
});
afterEach(cleanup);

describe('AdminPaymentsPanel with finance', () => {
  it('shows the income total, the other income and the outside refund', async () => {
    mockPage(income, refund);
    show();

    expect((await screen.findAllByText('Falta soporte')).length).toBeGreaterThan(0);
    expect(screen.getByText('Ingresos')).toBeTruthy();
    expect(screen.getAllByText('Otro ingreso · Venta').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sin cuenta').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Taller de Heels').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Devuelto').length).toBeGreaterThan(0);
  });

  it('hides income without its permission', async () => {
    permissions = [];
    mockPage();
    show();

    expect(await screen.findByText('Por revisar')).toBeTruthy();
    expect(screen.queryByText('Ingresos')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Registrar otro ingreso' })).toBeNull();
  });

  it('downloads the income with the current filters', async () => {
    mockPage(income);
    const download = vi.spyOn(DansshipAPI.financeAdmin, 'downloadIncome').mockResolvedValue();

    show();
    await screen.findAllByText('Falta soporte');
    await choose('Tipo de compra', 'Otro ingreso');
    fireEvent.click(await screen.findByRole('button', { name: 'Descargar' }));

    await waitFor(() =>
      expect(download).toHaveBeenCalledWith({ q: undefined, purchase_type: 'other_income', month: undefined }),
    );
  });

  it('keeps the money of a collaborator apart', async () => {
    const list = mockPage(income);

    show();
    await screen.findAllByText('Falta soporte');
    await choose('Factura', 'Por facturar');
    await choose('Tipo de compra', 'Evento en colaboración');

    expect(await screen.findByText(/Este dinero es del colaborador/)).toBeTruthy();
    expect(screen.queryByText('Ingresos')).toBeNull();
    expect(screen.queryByLabelText('Factura')).toBeNull();
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.objectContaining({ purchase_type: 'collaboration', billing_status: undefined }),
        1,
        20,
      ),
    );
  });

  it('voids an income with a reason and explains an invoice in force', async () => {
    mockPage(income);
    const voidIncome = vi
      .spyOn(DansshipAPI.financeAdmin, 'voidOtherIncome')
      .mockResolvedValueOnce(failure('OTHER_INCOME_INVOICED'))
      .mockResolvedValueOnce(ok(undefined));

    show();
    fireEvent.click((await screen.findAllByRole('button', { name: 'Ver' }))[0]);
    const detail = await screen.findByRole('dialog');

    expect(within(detail).getByText('Registrado por:')).toBeTruthy();
    fireEvent.click(within(detail).getByRole('button', { name: 'Anular' }));
    type('Motivo', 'Valor errado');
    fireEvent.click(screen.getByRole('button', { name: 'Anular ingreso' }));
    await waitFor(() => expect(voidIncome).toHaveBeenCalledWith('inc-1', 'Valor errado'));
    // It failed: the dialog stays open to try again.
    await waitFor(() =>
      expect((screen.getByRole('button', { name: 'Anular ingreso' }) as HTMLButtonElement).disabled).toBe(false),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Anular ingreso' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('does not offer to void an invoiced income', async () => {
    mockPage({ ...income, billing: { ...billing, billing_status: 'invoiced', invoice_number: 'FE-1' } });
    show();
    fireEvent.click((await screen.findAllByRole('button', { name: 'Ver' }))[0]);

    const detail = await screen.findByRole('dialog');

    expect(within(detail).queryByRole('button', { name: 'Anular' })).toBeNull();
  });

  it('invoices the income of someone without an account on its own', async () => {
    mockPage(income);
    const others = vi.spyOn(DansshipAPI.electronicInvoicesAdmin, 'listPayments');

    show();
    fireEvent.click((await screen.findAllByRole('button', { name: 'Ver' }))[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Registrar factura' }));

    expect(await screen.findByLabelText('Valor facturado')).toBeTruthy();
    expect(others).not.toHaveBeenCalled();
  });

  it('shows an outside refund without actions', async () => {
    mockPage(refund);
    show();
    fireEvent.click((await screen.findAllByRole('button', { name: 'Ver' }))[0]);

    const detail = await screen.findByRole('dialog');

    expect(within(detail).getByText('Mariana López · mariana@example.com')).toBeTruthy();
    expect(within(detail).queryByRole('button', { name: 'Anular' })).toBeNull();
  });
});

describe('RegisterIncomeDialog', () => {
  const open = (onSaved = vi.fn()) => {
    render(
      <MemoryRouter>
        <RegisterIncomeDialog onClose={vi.fn()} onSaved={onSaved} />
      </MemoryRouter>,
    );

    return onSaved;
  };
  const saveButton = () => screen.getByRole('button', { name: 'Registrar' }) as HTMLButtonElement;

  it('registers a transfer and reuses its key when it is sent again', async () => {
    const register = vi
      .spyOn(DansshipAPI.financeAdmin, 'registerOtherIncome')
      .mockResolvedValueOnce(failure('INCOME_TYPE_INACTIVE'))
      .mockResolvedValueOnce(ok({ id: 'inc-1' }));
    const onSaved = open();

    await screen.findByLabelText('Nombre de quien pagó');
    expect(saveButton().disabled).toBe(true);
    type('Nombre de quien pagó', 'Colegio San Mateo');
    type('Fecha en que entró', '2027-01-09');
    type('Valor', '100000');
    type('Descripción', 'Clase para empresas');
    await choose('Tipo de ingreso', 'Venta');
    fireEvent.click(saveButton());

    await waitFor(() => expect(register).toHaveBeenCalledTimes(1));
    expect(register.mock.calls[0][0]).toMatchObject({
      user_id: null,
      payer_name: 'Colegio San Mateo',
      income_type_id: 'type-1',
      channel: 'transfer',
      received_on: '2027-01-09',
      amount: '100000',
    });
    await waitFor(() => expect(saveButton().disabled).toBe(false));
    fireEvent.click(saveButton());
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(register.mock.calls[1][0].idempotency_key).toBe(register.mock.calls[0][0].idempotency_key);
  });

  it('takes the date and the value from the Bold charge', async () => {
    const register = vi.spyOn(DansshipAPI.financeAdmin, 'registerOtherIncome').mockResolvedValue(ok({ id: 'inc-1' }));

    open();
    await screen.findByLabelText('Nombre de quien pagó');
    type('Nombre de quien pagó', 'Laura');
    type('Descripción', 'Clase privada');
    await choose('Tipo de ingreso', 'Venta');
    await choose('Medio de pago', 'Bold');
    expect(saveButton().disabled).toBe(true);
    await choose('Cobro de Bold', /CNPC5T9Q/);

    const amount = screen.getByLabelText('Valor') as HTMLInputElement;

    expect([amount.value, amount.disabled]).toEqual(['150000', true]);
    fireEvent.click(saveButton());
    await waitFor(() => expect(register).toHaveBeenCalled());
    const payload = register.mock.calls[0][0];

    expect(payload.bold_charge_reference).toBe('CNPC5T9Q');
    expect([payload.amount, payload.received_on]).toEqual([undefined, undefined]);
  });

  it('says when the registration has not started', async () => {
    vi.spyOn(DansshipAPI.financeAdmin, 'getOtherIncomeOptions').mockResolvedValue(
      ok({ ...OPTIONS, today: '2026-12-26' }),
    );
    open();

    expect(await screen.findByText(/Podrás registrar otros ingresos desde el 1 ene 2027/i)).toBeTruthy();
    expect(screen.queryByLabelText('Valor')).toBeNull();
  });

  it('offers a retry when it cannot load', async () => {
    vi.spyOn(DansshipAPI.financeAdmin, 'listIncomeTypes').mockResolvedValue(failure('X'));
    open();

    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });
});

describe('Income types', () => {
  it('adds a type and marks one as a sale', async () => {
    const create = vi.spyOn(DansshipAPI.financeAdmin, 'createIncomeType').mockResolvedValue(ok(TYPES[0]));
    const update = vi.spyOn(DansshipAPI.financeAdmin, 'updateIncomeType').mockResolvedValue(ok(TYPES[1]));

    render(
      <MemoryRouter>
        <RegisterIncomeDialog onClose={vi.fn()} onSaved={vi.fn()} />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Administrar tipos de ingreso' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Se factura: Antiguo' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith('type-2', { is_invoiceable: true }));
    fireEvent.click(await screen.findByRole('button', { name: 'Activar' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith('type-2', { is_active: true }));
    type('Nuevo tipo', ' Patrocinio ');
    await waitFor(() =>
      expect((screen.getByRole('button', { name: 'Agregar tipo' }) as HTMLButtonElement).disabled).toBe(false),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Agregar tipo' }));
    await waitFor(() => expect(create).toHaveBeenCalledWith({ name: 'Patrocinio', is_invoiceable: false }));
    await waitFor(() => expect((screen.getByLabelText('Nuevo tipo') as HTMLInputElement).value).toBe(''));
  });
});
