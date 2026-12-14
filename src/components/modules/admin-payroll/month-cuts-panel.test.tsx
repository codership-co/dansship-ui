import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { MonthCutsDialog } from './month-cuts-dialog';
import { MonthCutsPanel } from './month-cuts-panel';

import { DansshipAPI, DansshipAPIError, type MonthCuts } from '@core/api';
import '@core/i18n';

const api = DansshipAPI.instructorPaymentsAdmin;

function ok<T>(data: T) {
  return { ok: true as const, data, status: 200, error: null };
}

const december: MonthCuts = {
  year: 2026,
  month: 12,
  has_documents: false,
  cuts: [
    { number: 1, start_date: '2026-12-01', end_date: '2026-12-15', available_from: '2026-12-16' },
    { number: 2, start_date: '2026-12-16', end_date: '2026-12-31', available_from: '2026-12-24' },
  ],
};

function inUse() {
  const error = Object.assign(Object.create(DansshipAPIError.prototype) as DansshipAPIError, {
    body: { error_code: 'PAYMENT_MONTH_CUTS_IN_USE' },
  });

  return { ok: false, data: null, status: 409, error };
}

function mockList(months: Array<MonthCuts>) {
  return vi.spyOn(api, 'listMonthCuts').mockResolvedValue(ok({ months }) as never);
}

describe('MonthCutsPanel', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-18T15:00:00Z') });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('lists each month with its cuts and whether they are open', async () => {
    mockList([december]);
    render(<MonthCutsPanel />);

    expect(await screen.findByText('Diciembre 2026')).toBeInTheDocument();

    const [, first, second] = screen.getAllByRole('row');

    expect(within(first).getByText('1 al 15')).toBeInTheDocument();
    expect(within(first).getByText('Abierto')).toBeInTheDocument();
    expect(within(second).getByText('16 al 31')).toBeInTheDocument();
    expect(within(second).getByText('Próximo')).toBeInTheDocument();
  });

  it('does not offer to remove the cuts of a month that has cuentas', async () => {
    mockList([{ ...december, has_documents: true }]);
    render(<MonthCutsPanel />);

    expect(await screen.findByText('Ya tiene cuentas de cobro: los días no se pueden cambiar.')).toBeInTheDocument();
    expect(screen.queryByText('Quitar cortes')).not.toBeInTheDocument();
  });

  it('says when no month has cuts, and recovers from a failed load', async () => {
    const list = vi.spyOn(api, 'listMonthCuts').mockResolvedValue({ ok: false, data: null, status: 500 } as never);

    render(<MonthCutsPanel />);
    expect(await screen.findByText('No pudimos cargar los cortes')).toBeInTheDocument();

    list.mockResolvedValue(ok({ months: [] }) as never);
    fireEvent.click(screen.getByText('Reintentar'));
    expect(await screen.findByText('Ningún mes tiene cortes')).toBeInTheDocument();
  });

  it('asks before removing the cuts', async () => {
    mockList([december]);

    const remove = vi.spyOn(api, 'removeMonthCuts').mockResolvedValue(ok(null) as never);

    render(<MonthCutsPanel />);
    fireEvent.click(await screen.findByText('Quitar cortes'));
    expect(
      screen.getByText(
        'Diciembre 2026 vuelve a tener una sola cuenta de cobro por persona, que se abre el 1 de enero de 2027.',
      ),
    ).toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Quitar cortes' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith(2026, 12));
  });

  it('refreshes the list when someone generated a cuenta meanwhile', async () => {
    const list = mockList([december]);

    vi.spyOn(api, 'removeMonthCuts').mockResolvedValue(inUse() as never);
    render(<MonthCutsPanel />);
    fireEvent.click(await screen.findByText('Quitar cortes'));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Quitar cortes' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(list).toHaveBeenCalledTimes(2);
  });
});

describe('MonthCutsDialog', () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = () => undefined;
    Element.prototype.hasPointerCapture = () => false;
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function renderDialog(editing: MonthCuts | null) {
    const onSaved = vi.fn();

    render(<MonthCutsDialog editing={editing} configuredMonths={[december]} onClose={vi.fn()} onSaved={onSaved} />);

    return onSaved;
  }

  it('saves the edited days, with the next cut starting the day after', async () => {
    const save = vi.spyOn(api, 'saveMonthCuts').mockResolvedValue(ok(december) as never);
    const onSaved = renderDialog(december);

    fireEvent.change(screen.getByLabelText('Hasta el día'), { target: { value: '10' } });
    expect(screen.getByText('Corte 2 · del 11 al 31')).toBeInTheDocument();
    expect(screen.getByText(/El último corte se abre antes de que termine el mes/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Guardar cortes'));

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(save).toHaveBeenCalledWith(2026, 12, {
      cuts: [
        { start_date: '2026-12-01', end_date: '2026-12-10', available_from: '2026-12-16' },
        { start_date: '2026-12-11', end_date: '2026-12-31', available_from: '2026-12-24' },
      ],
    });
  });

  async function chooseMonth(name: string) {
    const select = screen.getByRole('combobox');

    select.focus();
    fireEvent.keyDown(select, { key: 'ArrowDown', code: 'ArrowDown' });
    fireEvent.click(await screen.findByRole('option', { name }));
  }

  it('splits a new month in two halves', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-18T15:00:00Z') });
    vi.spyOn(api, 'getMonthCuts').mockResolvedValue(
      ok({ year: 2027, month: 6, has_documents: false, cuts: [] }) as never,
    );

    const save = vi.spyOn(api, 'saveMonthCuts').mockResolvedValue(ok(december) as never);

    renderDialog(null);
    expect(screen.getByRole('button', { name: 'Guardar cortes' })).toBeDisabled();
    await chooseMonth('Junio 2027');

    expect(await screen.findByText('Corte 1 · del 1 al 15')).toBeInTheDocument();
    expect(screen.getByText('Corte 2 · del 16 al 30')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Guardar cortes'));
    await waitFor(() => expect(save).toHaveBeenCalledWith(2027, 6, expect.anything()));
  });

  it('checks the month again after a failure', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-18T15:00:00Z') });

    const check = vi.spyOn(api, 'getMonthCuts').mockResolvedValue({ ok: false, data: null, status: 500 } as never);

    renderDialog(null);
    await chooseMonth('Junio 2027');
    expect(await screen.findByText('No pudimos revisar ese mes.')).toBeInTheDocument();

    check.mockResolvedValue(ok({ year: 2027, month: 6, has_documents: false, cuts: [] }) as never);
    fireEvent.click(screen.getByText('Reintentar'));
    expect(await screen.findByText('Corte 1 · del 1 al 15')).toBeInTheDocument();
  });

  it('does not split a month that has cuts or cuentas', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-18T15:00:00Z') });
    vi.spyOn(api, 'getMonthCuts').mockResolvedValue(
      ok({ year: 2027, month: 1, has_documents: true, cuts: [] }) as never,
    );
    renderDialog(null);

    await chooseMonth('Diciembre 2026');
    expect(await screen.findByText('Diciembre 2026 ya tiene cortes. Edítalo desde la lista.')).toBeInTheDocument();

    await chooseMonth('Enero 2027');
    expect(
      await screen.findByText('Enero 2027 ya tiene cuentas de cobro, así que no se puede dividir en cortes.'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Se abre el')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar cortes' })).toBeDisabled();
  });

  it('does not save a cut that opens before the previous one', () => {
    renderDialog(december);
    fireEvent.change(screen.getAllByLabelText('Se abre el')[0], { target: { value: '2026-12-28' } });

    expect(screen.getByText('Debe ser después de la apertura del corte 1.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar cortes' })).toBeDisabled();
  });

  it('only moves the opening dates when the month has cuentas', () => {
    renderDialog({ ...december, has_documents: true });

    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByText('Agregar corte')).not.toBeInTheDocument();
    expect(screen.queryByText('Quitar')).not.toBeInTheDocument();
    expect(screen.getAllByLabelText('Se abre el')).toHaveLength(2);
  });
});
