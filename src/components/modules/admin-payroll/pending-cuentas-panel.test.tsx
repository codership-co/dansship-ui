import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PendingCuentasPanel } from './pending-cuentas-panel';

import { DansshipAPI, type PendingCuenta } from '@core/api';
import '@core/i18n';

const cuenta = (overrides: Partial<PendingCuenta> = {}): PendingCuenta => ({
  user_id: 'user-1',
  full_name: 'Ana López',
  email: 'ana@example.com',
  phone_country_code: '+57',
  phone_number: '300 000 0000',
  user_is_active: true,
  payment_type: 'hourly_classes',
  period_year: 2026,
  period_month: 11,
  cut_number: 0,
  covered_start: null,
  covered_end: null,
  available_from: '2026-12-01',
  reason: 'not_generated',
  missing_requirements: [],
  waiting_for: null,
  waiting_cut: null,
  estimated_amount: 100000,
  ...overrides,
});

const SECOND_CUT = {
  period_month: 12,
  cut_number: 2,
  covered_start: '2026-12-16',
  covered_end: '2026-12-31',
  available_from: '2026-12-24',
};

const list = vi.spyOn(DansshipAPI.instructorPaymentsAdmin, 'listPendingCuentas');
const open = vi.spyOn(window, 'open');

const PERIODS = [
  { year: 2026, month: 12 },
  { year: 2026, month: 11 },
];
const answer = (items: Array<PendingCuenta>, total = 0, periods = items.length ? PERIODS : []) =>
  ({ ok: true, data: { items, total_estimated_amount: total, periods } }) as never;

async function renderPanel(items: Array<PendingCuenta> | null) {
  list.mockResolvedValue((items ? answer(items) : { ok: false }) as never);
  render(
    <MemoryRouter>
      <PendingCuentasPanel />
    </MemoryRouter>,
  );
}

async function messageFor(item: PendingCuenta) {
  await renderPanel([item]);
  fireEvent.click(
    (
      await screen.findAllByRole('button', {
        name: `Escribirle a ${item.full_name} por WhatsApp`,
      })
    )[0],
  );

  const url = new URL(String(open.mock.calls[0][0]));

  expect(url.origin + url.pathname).toBe('https://wa.me/573000000000');

  return url.searchParams.get('text');
}

describe('PendingCuentasPanel', () => {
  beforeEach(() => {
    list.mockReset();
    open.mockReset().mockReturnValue(null);
  });
  afterEach(cleanup);

  it('shows the totals, the cut and the link to the person', async () => {
    list.mockResolvedValue(answer([cuenta(), cuenta({ ...SECOND_CUT, estimated_amount: 50000 })], 150000));
    render(
      <MemoryRouter>
        <PendingCuentasPanel />
      </MemoryRouter>,
    );

    expect(await screen.findByText('1 persona')).toBeTruthy();
    expect(screen.getByText(/150\.000/)).toBeTruthy();
    // One per layout (table and cards).
    expect(screen.getAllByText('Corte 2 · del 16 al 31')).toHaveLength(2);
    expect(screen.getAllByText('Abrió 24 dic 2026')).toHaveLength(2);
    expect(screen.getAllByText('ana@example.com')[0].closest('a')?.getAttribute('href')).toBe(
      '/admin/users/user-1?tab=payment-documents',
    );
  });

  it('writes a message for a cuenta that is ready', async () => {
    expect(await messageFor(cuenta())).toBe(
      'Hola, Ana. Te escribimos de Dansship. Ya puedes generar tu cuenta de cobro de noviembre de 2026 en tu perfil, en «Documentos de pago».',
    );
  });

  it('names the missing documents on screen and in the message', async () => {
    const text = await messageFor(
      cuenta({
        reason: 'missing_documents',
        missing_requirements: ['rut', 'social_security'],
      }),
    );

    expect(text).toContain('te falta completar: RUT, planilla de seguridad social.');
    expect(screen.getAllByText('Falta: RUT, planilla de seguridad social.')).toHaveLength(2);
  });

  it.each([
    ['generate', 'primero genera y confirma la del corte 1'],
    ['confirm', 'primero confirma la del corte 1'],
    ['dispute', 'primero debemos resolver tu desacuerdo con la del corte 1'],
  ] as const)('explains what holds the next cut: %s', async (waiting_for, expected) => {
    const text = await messageFor(
      cuenta({
        ...SECOND_CUT,
        reason: 'waiting_previous_cut',
        waiting_for,
        waiting_cut: 1,
      }),
    );

    expect(text).toContain('diciembre de 2026 (corte 2, del 16 al 31)');
    expect(text).toContain(expected);
  });

  it('offers no WhatsApp without a phone or when the team must fix the assignment', async () => {
    await renderPanel([
      cuenta({ phone_number: null }),
      cuenta({
        user_id: 'user-2',
        full_name: 'Eva Ruiz',
        reason: 'review_assignment',
        estimated_amount: null,
      }),
    ]);

    expect(await screen.findAllByText('Sin celular registrado')).toHaveLength(2);
    expect(screen.getAllByText('Revisar vinculación de pago')).toHaveLength(2);
    expect(screen.queryByText('WhatsApp')).toBeNull();
  });

  it('flags a deactivated user and opens the chat without a message', async () => {
    expect(await messageFor(cuenta({ user_is_active: false }))).toBeNull();
    expect(screen.getAllByText('Usuario desactivado')).toHaveLength(2);
    expect(screen.queryByText('Ya puede generarla.')).toBeNull();
  });

  it('asks the API to filter by person and shows its totals', async () => {
    await renderPanel([cuenta(), cuenta({ user_id: 'user-2', full_name: 'Eva Ruiz', email: null })]);
    expect(await screen.findByText('2 personas')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar u ocultar filtros' }));
    list.mockResolvedValue(answer([cuenta({ user_id: 'user-2', full_name: 'Eva Ruiz', email: null })], 70000));
    fireEvent.change(screen.getByLabelText('Persona'), {
      target: { value: 'eva' },
    });
    expect(await screen.findByText('1 persona')).toBeTruthy();
    expect(list).toHaveBeenLastCalledWith({ q: 'eva' });
    expect(screen.getByText(/70\.000/)).toBeTruthy();
    expect(screen.queryByText('Ana López')).toBeNull();

    list.mockResolvedValue(answer([], 0, PERIODS));
    fireEvent.change(screen.getByLabelText('Persona'), {
      target: { value: 'nadie' },
    });
    expect(await screen.findByText('No hay cuentas por generar con estos filtros.')).toBeTruthy();
  });

  it('clears a search still being typed when the filters are reset', async () => {
    await renderPanel([cuenta()]);
    fireEvent.click(await screen.findByRole('button', { name: 'Mostrar u ocultar filtros' }));
    fireEvent.change(screen.getByLabelText('Persona'), { target: { value: 'eva' } });
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ q: 'eva' }));

    fireEvent.change(screen.getByLabelText('Persona'), { target: { value: 'eva r' } });
    fireEvent.click(screen.getByRole('button', { name: 'Restablecer filtros' }));

    await waitFor(() => expect(list).toHaveBeenLastCalledWith({}));
    expect(screen.getByLabelText('Persona')).toHaveValue('');
  });

  it('says when every cuenta is generated', async () => {
    await renderPanel([]);
    expect(await screen.findByText('Todas las cuentas están generadas')).toBeTruthy();
  });

  it('offers to retry when it fails', async () => {
    await renderPanel(null);
    list.mockResolvedValue(answer([]));
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Todas las cuentas están generadas')).toBeTruthy();
  });
});
