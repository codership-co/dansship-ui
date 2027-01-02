import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DangerZone } from './danger-zone';

import { type AccountDeletionPreview, DansshipAPI, DansshipAPIError } from '@core/api';
import { AUTH_SESSION_KEY } from '@core/constants';
import '@core/i18n';

// Radix measures its checkboxes; jsdom has no ResizeObserver.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const ok = (data: unknown) => ({ ok: true, data }) as never;
const fail = (error_code: string) =>
  ({ ok: false, error: new DansshipAPIError({ error_code } as never, 400, 'x') }) as never;

const preview: AccountDeletionPreview = {
  plans: [{ name: 'Plan 8', remaining_classes: 5 }],
  points: 120,
  medals: 1,
  bookings: [{ class_name: 'Salsa', start_time: '2027-01-06T02:00:00Z' }],
  unclaimed_gifts: 0,
  wallet_balance: '45000.00',
  minors: ['Sara'],
  matters: [{ code: 'event_installments', count: 1, amount: '30000.00', ends_on: null }],
  due_on: '2027-01-25',
  needs_team_review: false,
  masked_email: 'c•••a@example.com',
  terms_path: '/assets/legal/terminos-eliminacion-cuenta.pdf',
  requested_at: null,
};
const api = DansshipAPI.accountDeletion;
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

async function openWith(changes: Partial<AccountDeletionPreview> = {}) {
  vi.spyOn(api, 'getPreview').mockResolvedValue(ok({ ...preview, ...changes }));
  render(<DangerZone />);
  click('Eliminar cuenta');
  await screen.findByRole('dialog');
}

async function goToCode() {
  fireEvent.click(await screen.findByRole('checkbox'));
  click('Continuar');

  return screen.findByLabelText('Código');
}

describe('DeleteAccountDialog', () => {
  const assign = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('location', { ...window.location, assign });
    vi.spyOn(api, 'sendCode').mockResolvedValue(ok({ masked_email: preview.masked_email, expires_in_minutes: 10 }));
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    assign.mockClear();
  });

  it('says what is lost, the wallet too, and what stays pending', async () => {
    await openWith();

    expect(await screen.findByText('5 clases disponibles')).toBeInTheDocument();
    expect(screen.getByText(/45\.000/)).toBeInTheDocument();
    expect(screen.getByText('120 puntos · 1 medalla')).toBeInTheDocument();
    // 9 pm of the 5th in Bogota.
    expect(screen.getByText('Se cancela la del 5 de enero de 2027')).toBeInTheDocument();
    expect(screen.getByText('También se borra el perfil de Sara')).toBeInTheDocument();
    expect(screen.getByText('Tienes cuotas de un evento por resolver.')).toBeInTheDocument();
    expect(screen.getByText('A más tardar el 25 de enero de 2027.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'términos de eliminación de cuenta' })).toHaveAttribute(
      'href',
      '/legal?tab=account-deletion-terms',
    );
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
    expect(api.sendCode).not.toHaveBeenCalled();
  });

  it('deletes with the code and closes the session at the end', async () => {
    const confirm = vi.spyOn(api, 'confirm').mockResolvedValue(ok({ status: 'completed', matters: [], due_on: null }));
    const loggedOut = vi.fn();
    window.addEventListener('auth:logout', loggedOut, { once: true });
    localStorage.setItem(AUTH_SESSION_KEY, '1');
    await openWith({ matters: [] });
    const code = await goToCode();

    fireEvent.change(code, { target: { value: '12 34-5' } });
    expect(screen.getByRole('button', { name: 'Eliminar mi cuenta' })).toBeDisabled();
    fireEvent.change(code, { target: { value: '123456' } });
    click('Eliminar mi cuenta');

    expect(await screen.findByRole('dialog', { name: 'Eliminamos tu cuenta' })).toBeInTheDocument();
    expect(confirm).toHaveBeenCalledWith({ code: '123456', terms_accepted: true });
    // The result stays open, and nothing tries to renew the session that no longer exists.
    expect(loggedOut).not.toHaveBeenCalled();
    expect(localStorage.getItem(AUTH_SESSION_KEY)).toBeNull();
    click('Ir al inicio');
    expect(loggedOut).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledWith('/');
  });

  it('explains a wrong code and lets the person try again', async () => {
    vi.spyOn(api, 'confirm').mockResolvedValue(fail('AUTH_OTP_INVALID'));
    await openWith();
    fireEvent.change(await goToCode(), { target: { value: '000000' } });
    click('Eliminar mi cuenta');

    expect(await screen.findByRole('alert')).toHaveTextContent('El código no es correcto o ya venció');
    click('Enviar otro código');
    expect(await screen.findByText('Listo, te enviamos otro código.')).toBeInTheDocument();
    expect(screen.getByLabelText('Código')).toHaveValue('');
  });

  it('stays on the first step when the code could not be sent', async () => {
    vi.spyOn(api, 'sendCode').mockResolvedValue(fail('TOO_MANY_REQUESTS'));
    await openWith();
    fireEvent.click(await screen.findByRole('checkbox'));
    click('Continuar');

    expect(await screen.findByRole('alert')).toHaveTextContent('Hiciste muchos intentos seguidos');
    expect(screen.queryByLabelText('Código')).not.toBeInTheDocument();
  });

  it('sends the request of a team account and keeps the session', async () => {
    vi.spyOn(api, 'confirm').mockResolvedValue(
      ok({ status: 'team_review', matters: [{ code: 'team_account', count: 1 }], due_on: '2027-01-25' }),
    );
    localStorage.setItem(AUTH_SESSION_KEY, '1');
    await openWith({ needs_team_review: true });
    fireEvent.change(await goToCode(), { target: { value: '123456' } });
    click('Enviar solicitud');

    expect(await screen.findByRole('dialog', { name: 'Recibimos tu solicitud' })).toBeInTheDocument();
    click('Entendido');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(assign).not.toHaveBeenCalled();
    expect(localStorage.getItem(AUTH_SESSION_KEY)).toBe('1');
  });

  it('does not ask twice for the same team account', async () => {
    await openWith({ needs_team_review: true, requested_at: '2027-01-02T15:00:00Z' });

    expect(await screen.findByText(/Ya pediste eliminar tu cuenta/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continuar' })).not.toBeInTheDocument();
  });

  it('offers to retry when the information does not load', async () => {
    const load = vi.spyOn(api, 'getPreview').mockResolvedValue(fail('INTERNAL_SERVER_ERROR'));
    render(<DangerZone />);
    click('Eliminar cuenta');
    await screen.findByText('No pudimos cargar esta información. Intenta de nuevo.');
    load.mockResolvedValue(ok(preview));
    click('Reintentar');

    expect(await screen.findByText('5 clases disponibles')).toBeInTheDocument();
  });
});
