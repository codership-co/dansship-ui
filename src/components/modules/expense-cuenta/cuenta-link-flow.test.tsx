import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CuentaLinkFlow } from './cuenta-link-flow';

import { DansshipAPI, DansshipAPIError } from '@core/api';
import { hideCuentaLinkToken, readCuentaLinkToken } from '@core/cuenta-link-token';
import '@core/i18n';

const ok = <T,>(data: T) => ({ ok: true as const, data, status: 200, error: null }) as never;
const failure = (code: string, details?: object) =>
  ({
    ok: false,
    data: null,
    status: 422,
    error: Object.assign(Object.create(DansshipAPIError.prototype), { body: { error_code: code, details } }),
  }) as never;

const CUENTA = {
  company_name: 'Dansship',
  company_nit: '900',
  full_name: 'Mateo Rincón',
  document_type: 'CC',
  document_number: '1020',
  concept: 'Videos de la clausura',
  amount: 800000,
  amount_clause: 'ochocientos mil pesos ($800.000 M/CTE)',
  generation_date: '20 de enero de 2027',
  account: { bank_name: 'Bancolombia', account_type: 'savings' as const, account_number_end: '2222' },
  has_rut: true,
  has_bank_certificate: false,
  can_edit: true,
};
const ACCESS = { token: 'secreto', document_number: '1020' };
const api = DansshipAPI.expenseCuentas;
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const files = () => [...document.querySelectorAll<HTMLInputElement>('input[type=file]')];

async function openIt(cuenta: object = CUENTA) {
  vi.spyOn(api, 'open').mockResolvedValue(ok(cuenta));
  render(<CuentaLinkFlow token='secreto' />);
  type('Número de documento', '1020');
  fireEvent.click(button('Continuar'));
  await screen.findByText('Hola, Mateo');
}

async function addSignature() {
  fireEvent.click(button('Ver cuenta de cobro'));
  expect(button('Firmar y confirmar').disabled).toBe(true);
  vi.spyOn(api, 'uploadFile').mockResolvedValue('pending/firma.png');
  fireEvent.change(files()[0], { target: { files: [new File(['x'], 'firma.png', { type: 'image/png' })] } });
  await waitFor(() => expect(button('Firmar y confirmar').disabled).toBe(false));
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:firma');
  URL.revokeObjectURL = vi.fn();
  window.scrollTo = vi.fn() as never;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  sessionStorage.clear();
  window.history.replaceState(null, '', '/');
});

describe('CuentaLinkFlow', () => {
  it('asks for the document first and says how many attempts are left', async () => {
    vi.spyOn(api, 'open')
      .mockResolvedValueOnce(failure('EXPENSE_CUENTA_DOCUMENT_MISMATCH', { attempts_left: 1 }))
      .mockResolvedValueOnce(failure('EXPENSE_CUENTA_LINK_INVALID'));
    render(<CuentaLinkFlow token='secreto' />);
    expect(screen.queryByText('Videos de la clausura')).toBeNull();
    type('Número de documento', '9');
    fireEvent.click(button('Continuar'));
    expect(await screen.findByText('Ese documento no coincide. Te queda 1 intento.')).toBeTruthy();
    type('Número de documento', '8');
    fireEvent.click(button('Continuar'));
    expect(await screen.findByText('Este enlace ya no sirve')).toBeTruthy();
  });

  it('is closed without a token', () => {
    render(<CuentaLinkFlow token='' />);
    expect(screen.getByText('Este enlace ya no sirve')).toBeTruthy();
  });

  it('signs with the saved account, shown masked', async () => {
    await openIt();
    expect(screen.getByText('Bancolombia · Ahorros ••••2222')).toBeTruthy();
    await addSignature();
    expect(screen.getByText('ochocientos mil pesos ($800.000 M/CTE)')).toBeTruthy();
    // The texts of the payroll cuenta, with the description of the expense as its concept.
    expect(screen.getByText(/^Concepto: Videos de la clausura\.$/)).toBeTruthy();
    expect(document.querySelector('article')?.textContent).toContain(
      'por favor realizarlos al banco Bancolombia, cuenta de ahorros con número: ••••2222 a mi nombre.',
    );

    const sign = vi.spyOn(api, 'sign').mockResolvedValue(ok(undefined));

    fireEvent.click(button('Firmar y confirmar'));
    expect(await screen.findByText('Cuenta de cobro confirmada')).toBeTruthy();
    expect(sign).toHaveBeenCalledWith({
      ...ACCESS,
      full_name: 'Mateo Rincón',
      bank_account: undefined,
      rut_file_key: undefined,
      bank_certificate_file_key: undefined,
      signature_file_key: 'pending/firma.png',
    });
  });

  it('changes the account and keeps what was typed when it fails', async () => {
    await openIt();
    fireEvent.click(button('Cambiar cuenta'));
    expect(button('Ver cuenta de cobro').disabled).toBe(true);
    type('Banco', 'Nequi');
    type('Número de cuenta', ' 300123 ');
    await addSignature();
    expect(document.querySelector('article')?.textContent).toContain(
      'al banco Nequi, cuenta de ahorros con número: 300123',
    );

    const sign = vi.spyOn(api, 'sign').mockResolvedValue(failure('OTHER'));

    fireEvent.click(button('Firmar y confirmar'));
    await waitFor(() => expect(sign).toHaveBeenCalled());
    expect(sign.mock.calls[0][0].bank_account).toEqual({
      account_type: 'savings',
      account_number: '300123',
      bank_name: 'Nequi',
    });
    await waitFor(() => expect(button('Corregir mis datos').disabled).toBe(false));
    fireEvent.click(button('Corregir mis datos'));
    expect((screen.getByLabelText('Banco') as HTMLInputElement).value).toBe('Nequi');
    fireEvent.click(button('Dejar la que tenía'));
    expect(screen.getByText('Bancolombia · Ahorros ••••2222')).toBeTruthy();
  });

  it('needs the RUT and refuses files that are too big', async () => {
    await openIt({ ...CUENTA, has_rut: false });
    expect(button('Ver cuenta de cobro').disabled).toBe(true);

    const upload = vi.spyOn(api, 'uploadFile').mockResolvedValue('pending/rut.pdf');
    const pdf = new File(['x'], 'rut.pdf', { type: 'application/pdf' });

    Object.defineProperty(pdf, 'size', { value: 11 * 1024 * 1024, configurable: true });
    fireEvent.change(files()[0], { target: { files: [pdf] } });
    expect(upload).not.toHaveBeenCalled();
    Object.defineProperty(pdf, 'size', { value: 10 });
    fireEvent.change(files()[0], { target: { files: [pdf] } });
    await waitFor(() => expect(button('Ver cuenta de cobro').disabled).toBe(false));
    expect(upload).toHaveBeenCalledWith(ACCESS, 'rut', pdf);
    // Files are never opened from the link.
    expect(screen.queryByRole('button', { name: 'Ver archivo' })).toBeNull();
  });

  it('locks the data of who has their own account', async () => {
    await openIt({ ...CUENTA, can_edit: false });
    expect((screen.getByLabelText('Nombre completo') as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Cambiar cuenta' })).toBeNull();
    expect(screen.getByText(/entra a tu perfil/)).toBeTruthy();
  });

  it('sends why the person disagrees', async () => {
    await openIt();
    fireEvent.click(button('Ver cuenta de cobro'));

    const disagree = vi.spyOn(api, 'disagree').mockResolvedValue(ok(undefined));

    fireEvent.click(button('No estoy de acuerdo'));
    type('Motivo', 'El valor no es');
    fireEvent.click(button('Enviar'));
    expect(await screen.findByText('Recibimos tu mensaje')).toBeTruthy();
    expect(disagree).toHaveBeenCalledWith({ ...ACCESS, reason: 'El valor no es' });
  });
});

describe('cuenta link token', () => {
  it('leaves the address and survives a reload', () => {
    window.history.replaceState(null, '', '/cuenta-de-cobro#secreto');
    hideCuentaLinkToken();
    expect(window.location.href).not.toContain('secreto');
    expect(readCuentaLinkToken()).toBe('secreto');
  });

  it('ignores the hash of other pages', () => {
    window.history.replaceState(null, '', '/plans#secreto');
    hideCuentaLinkToken();
    expect(window.location.hash).toBe('#secreto');
    expect(sessionStorage.length).toBe(0);
  });
});
