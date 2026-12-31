import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ExpensesPanel } from './expenses-panel';

import { DansshipAPI, DansshipAPIError } from '@core/api';
import '@core/i18n';

function ok<T>(data: T) {
  return { ok: true as const, data, status: 200, error: null } as never;
}

function failure(code: string) {
  const error = Object.assign(Object.create(DansshipAPIError.prototype), {
    body: { error_code: code },
  });

  return { ok: false, data: null, status: 409, error } as never;
}

const OPTIONS = {
  starts_on: '2027-01-01',
  today: '2027-01-20',
  types: [{ id: 'type-1', name: 'Eventos', is_active: true }],
  events: [{ id: 'event-1', name: 'Clausura' }],
  payers: [{ id: 'admin-1', name: 'Julieth Prueba' }],
};
const MATEO = {
  kind: 'person',
  id: 'user-1',
  name: 'Mateo Rincón',
  email: 'mateo@example.com',
  document_type: 'CC',
  document_number: '1020',
  bank_name: 'Bancolombia',
  account_type: 'savings',
  account_number: '123',
  has_rut: false,
  has_bank_certificate: false,
  is_editable: true,
  account_change_id: null as string | null,
};
const EXPENSE = {
  kind: 'expense',
  id: 'exp-1',
  payee_name: 'Mateo Rincón',
  payee_document: 'CC 1020',
  expense_type_name: 'Eventos',
  event_name: 'Clausura',
  description: 'Videos de la clausura',
  amount: 100000,
  paid_amount: 40000,
  state: 'owed',
  missing_support: true,
  listed_on: '2027-01-10',
  due_on: '2027-01-30',
};
const ADVANCE = {
  kind: 'payroll',
  id: 'adv-1',
  concept: 'advance',
  payee_name: 'Laura Prueba',
  period_year: null,
  period_month: null,
  amount: 5000,
  listed_on: '2027-01-11',
};
const PAYMENT = {
  id: 'pay-1',
  amount: 40000,
  paid_on: '2027-01-12',
  paid_by: { id: 'admin-1', name: 'Julieth Prueba' },
  is_to_reimburse: true,
  reimbursed_on: null,
  voided_at: null,
  void_reason: null,
};
const DETAIL = {
  ...EXPENSE,
  payee: MATEO,
  remaining: 60000,
  void_reason: null,
  payments: [PAYMENT],
  cuenta: null as object | null,
};

const api = DansshipAPI.expensesAdmin;
const PDF = new File(['x'], 'soporte.pdf', { type: 'application/pdf' });

const show = () =>
  render(
    <MemoryRouter>
      <ExpensesPanel />
    </MemoryRouter>,
  );
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
// The filters behind a dialog share some labels.
const field = (label: string) => {
  const dialog = screen.queryAllByRole('dialog').at(-1);

  return (dialog ? within(dialog) : screen).getByLabelText(label) as HTMLInputElement;
};
const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } });
const attach = (group: string) => {
  const input = screen.getByRole('group', { name: group }).querySelector('input') as HTMLInputElement;

  fireEvent.change(input, { target: { files: [PDF] } });
};

async function choose(label: string, option: string) {
  fireEvent.keyDown(field(label), { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  vi.restoreAllMocks();
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  vi.spyOn(api, 'getOptions').mockResolvedValue(ok(OPTIONS));
  vi.spyOn(api, 'uploadFile').mockResolvedValue('file-key');
  vi.spyOn(api, 'searchPayees').mockResolvedValue(ok([MATEO]));
  vi.spyOn(api, 'get').mockResolvedValue(ok(DETAIL));
  vi.spyOn(api, 'list').mockResolvedValue(
    ok({
      items: [EXPENSE, ADVANCE],
      total: 2,
      page: 1,
      page_size: 20,
      summary: {
        owed: 60000,
        owed_count: 1,
        overdue_count: 1,
        to_reimburse: 40000,
        to_reimburse_count: 1,
        spent: 5000,
      },
    }),
  );
});
afterEach(cleanup);

describe('ExpensesPanel', () => {
  it('lists expenses and the read-only rows of Nómina', async () => {
    show();
    expect((await screen.findAllByText('Videos de la clausura')).length).toBeGreaterThan(0);
    expect(screen.getByText('1 gasto · 1 vencido')).toBeTruthy();
    expect(screen.getAllByText('Falta soporte').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Ver en Nómina' })[0].getAttribute('href')).toContain('tab=adjustments');
  });

  it('filters by the money paid in Nómina', async () => {
    show();
    await screen.findAllByText('Videos de la clausura');
    await choose('Tipo de gasto', 'Nómina');
    await waitFor(() =>
      expect(api.list).toHaveBeenLastCalledWith(
        expect.objectContaining({
          only_payroll: true,
          expense_type_id: undefined,
        }),
        1,
        20,
      ),
    );
  });

  it('offers a retry when it fails', async () => {
    vi.spyOn(api, 'list').mockResolvedValue(failure('X'));
    show();
    expect(await screen.findByText('No pudimos cargar los gastos.')).toBeTruthy();
    expect(button('Reintentar')).toBeTruthy();
  });
});

describe('RegisterExpenseDialog', () => {
  const open = async () => {
    show();
    await waitFor(() => expect(button('Registrar gasto').disabled).toBe(false));
    fireEvent.click(button('Registrar gasto'));
    type('A quién se le paga', 'mateo');
    fireEvent.click(await screen.findByRole('button', { name: /Mateo Rincón/ }));
    await choose('Tipo de gasto', 'Eventos');
    type('Descripción', 'Videos');
    type('Valor', '100000');
  };

  it('needs the document of who gets the link', async () => {
    vi.spyOn(api, 'searchPayees').mockResolvedValue(ok([{ ...MATEO, document_number: null }]));
    await open();
    expect(screen.getByText(/Faltan su documento o su cuenta/)).toBeTruthy();
    expect(button('Registrar').disabled).toBe(true);
    await choose('Cuenta de cobro', 'Subir una ya firmada');
    expect(button('Registrar').disabled).toBe(false);
  });

  it('registers what is still owed', async () => {
    const createLink = vi
      .spyOn(api, 'createCuentaLink')
      .mockResolvedValue(ok({ url: null, sent_to: 'mateo@example.com', expires_at: '2027-01-27T15:00:00Z' }));
    const register = vi.spyOn(api, 'register').mockResolvedValue(ok({ id: 'exp-1' }));

    await open();
    type('Fecha límite de pago (opcional)', '2027-02-01');
    fireEvent.click(button('Registrar'));
    await waitFor(() => expect(register).toHaveBeenCalled());
    expect(register.mock.calls[0][0]).toMatchObject({
      user_id: 'user-1',
      company_id: null,
      amount: '100000',
      due_on: '2027-02-01',
      payment: undefined,
    });
    // By default the person gets the link to sign.
    await waitFor(() => expect(createLink).toHaveBeenCalledWith('exp-1', true));
  });

  it('asks for the receipt of what was already paid and keeps its keys when it is sent again', async () => {
    const register = vi
      .spyOn(api, 'register')
      .mockResolvedValueOnce(failure('EXPENSE_TYPE_INACTIVE'))
      .mockResolvedValueOnce(ok({ id: 'exp-1' }));

    await open();
    await choose('Pago', 'Ya se pagó');
    await choose('Quién pagó', 'Julieth Prueba');
    expect(button('Registrar').disabled).toBe(true);
    attach('Comprobante de egreso');
    await waitFor(() => expect(button('Registrar').disabled).toBe(false));
    fireEvent.click(button('Registrar'));
    await waitFor(() => expect(register).toHaveBeenCalledTimes(1));
    expect(register.mock.calls[0][0].payment).toMatchObject({
      paid_by_user_id: 'admin-1',
      paid_on: '2027-01-20',
      amount: '100000',
      receipt_file_key: 'file-key',
    });
    await waitFor(() => expect(button('Registrar').disabled).toBe(false));
    fireEvent.click(button('Registrar'));
    await waitFor(() => expect(register).toHaveBeenCalledTimes(2));
    expect(register.mock.calls[1][0].idempotency_key).toBe(register.mock.calls[0][0].idempotency_key);
    expect(register.mock.calls[1][0].payment?.idempotency_key).toBe(register.mock.calls[0][0].payment?.idempotency_key);
  });

  it('blocks a payment above the expense and before the start date', async () => {
    await open();
    await choose('Pago', 'Ya se pagó');
    attach('Comprobante de egreso');
    fireEvent.change(document.getElementById('expense-paid-amount') as HTMLElement, { target: { value: '100001' } });
    expect(await screen.findByText('Supera el valor del gasto.')).toBeTruthy();
    expect(button('Registrar').disabled).toBe(true);
    cleanup();

    vi.spyOn(api, 'getOptions').mockResolvedValue(ok({ ...OPTIONS, today: '2026-12-27' }));
    await open();
    await choose('Pago', 'Ya se pagó');
    expect(screen.getByRole('status').textContent).toContain('Podrás registrar egresos desde');
    expect(button('Registrar').disabled).toBe(true);
  });

  it('creates a person with their account and terms', async () => {
    const create = vi.spyOn(api, 'createPerson').mockResolvedValue(ok({ payee: MATEO, created: true }));

    show();
    await waitFor(() => expect(button('Registrar gasto').disabled).toBe(false));
    fireEvent.click(button('Registrar gasto'));
    type('A quién se le paga', 'Mateo');
    fireEvent.click(await screen.findByRole('button', { name: 'Crear «Mateo»' }));
    type('Correo', 'mateo@example.com');
    type('Número', '1020');
    await choose('Tipo de cuenta', 'Llave');
    type('Llave (cédula, celular, correo o código)', '@mateo');
    expect(screen.queryByText('Certificado bancario (opcional)')).toBeNull();
    expect(screen.getByRole('link', { name: 'términos' })).toBeTruthy();
    expect(button('Guardar').disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(button('Guardar'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0][0]).toMatchObject({
      full_name: 'Mateo',
      terms_accepted: true,
      bank_account: {
        account_type: 'bre_b',
        account_number: '@mateo',
        bank_name: null,
      },
    });
    expect(await screen.findByRole('button', { name: 'Editar datos' })).toBeTruthy();
  });

  it('locks what the owner of the account saved', async () => {
    vi.spyOn(api, 'searchPayees').mockResolvedValue(ok([{ ...MATEO, is_editable: false, bank_name: null }]));
    await open();
    fireEvent.click(button('Editar datos'));

    expect(field('Número de cuenta').disabled).toBe(true);
    expect(field('Banco').disabled).toBe(false);
  });
});

describe('ExpenseDetailDialog', () => {
  const open = async () => {
    show();
    fireEvent.click((await screen.findAllByRole('button', { name: 'Ver' }))[0]);

    return screen.findByRole('dialog');
  };

  it('shows where to pay and attaches the missing support', async () => {
    const save = vi.spyOn(api, 'attachSupport').mockResolvedValue(ok(null));
    const dialog = await open();

    expect(await within(dialog).findByText('Bancolombia · Ahorros · 123')).toBeTruthy();
    attach('O sube una ya firmada');
    await waitFor(() => expect(save).toHaveBeenCalledWith('exp-1', 'file-key'));
  });

  it('copies a new link and shows it', async () => {
    const url = 'https://dansship.com/cuenta-de-cobro#secreto';
    const createLink = vi.spyOn(api, 'createCuentaLink').mockResolvedValue(ok({ url, sent_to: null, expires_at: '' }));

    await open();
    fireEvent.click(await screen.findByRole('button', { name: 'Copiar enlace nuevo' }));
    expect(((await screen.findByLabelText('Enlace de la cuenta de cobro')) as HTMLInputElement).value).toBe(url);
    expect(createLink).toHaveBeenCalledWith('exp-1', false);
  });

  it('shows why the person disagreed and what was signed', async () => {
    const cuenta = { id: 'c-1', expires_at: '2027-01-27T15:00:00Z', closed_at: null };
    const get = vi.spyOn(api, 'get');

    get.mockResolvedValue(ok({ ...DETAIL, cuenta: { ...cuenta, state: 'disagreed', disagree_reason: 'No es' } }));
    await open();
    expect(await screen.findByText('En desacuerdo')).toBeTruthy();
    expect(screen.getByText('No es')).toBeTruthy();
    cleanup();

    get.mockResolvedValue(
      ok({ ...DETAIL, missing_support: false, cuenta: { ...cuenta, state: 'signed', disagree_reason: null } }),
    );
    await open();
    expect(await screen.findByRole('button', { name: 'Ver cuenta de cobro' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Enviar enlace/ })).toBeNull();
  });

  it('pays nothing until a changed account is confirmed', async () => {
    const confirm = vi.spyOn(api, 'confirmAccountChange').mockResolvedValue(ok(null));

    vi.spyOn(api, 'get').mockResolvedValue(ok({ ...DETAIL, payee: { ...MATEO, account_change_id: 'change-1' } }));
    await open();
    fireEvent.click(await screen.findByRole('button', { name: 'Ya la confirmé con la persona' }));
    expect(screen.queryByRole('button', { name: 'Registrar egreso' })).toBeNull();
    await waitFor(() => expect(confirm).toHaveBeenCalledWith('change-1'));
  });

  it('reimburses who paid, always the same amount', async () => {
    const reimburse = vi.spyOn(api, 'reimburse').mockResolvedValue(ok(null));

    await open();
    fireEvent.click(await screen.findByRole('button', { name: 'Registrar reembolso' }));
    expect(screen.queryByLabelText('Quién pagó')).toBeNull();
    expect((document.getElementById('expense-paid-amount') as HTMLInputElement).disabled).toBe(true);
    attach('Comprobante de egreso');
    await waitFor(() => expect(button('Registrar').disabled).toBe(false));
    fireEvent.click(button('Registrar'));
    await waitFor(() =>
      expect(reimburse).toHaveBeenCalledWith('pay-1', {
        paid_on: '2027-01-20',
        receipt_file_key: 'file-key',
      }),
    );
  });

  it('voids one payment with a reason', async () => {
    const voidPayment = vi.spyOn(api, 'voidPayment').mockResolvedValue(ok(null));

    await open();
    fireEvent.click(await screen.findByRole('button', { name: 'Anular egreso' }));
    type('Motivo', 'Valor errado');

    const confirm = screen.getAllByRole('button', { name: 'Anular egreso' }).at(-1) as HTMLElement;

    fireEvent.click(confirm);
    await waitFor(() => expect(voidPayment).toHaveBeenCalledWith('pay-1', 'Valor errado'));
  });

  it('has no actions once voided', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(
      ok({
        ...DETAIL,
        state: 'voided',
        remaining: 0,
        void_reason: 'Duplicado',
      }),
    );

    const dialog = await open();

    expect(await within(dialog).findByText('Duplicado')).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: /Anular|Registrar/ })).toBeNull();
  });
});
