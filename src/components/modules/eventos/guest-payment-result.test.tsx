import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GuestPaymentResult } from './guest-payment-result';

import { DansshipAPI, PaymentMethod, PaymentStatus, saveGuestPass } from '@core/api';
import '@core/i18n';

function renderAt(entry: string | { pathname: string; search?: string; state?: unknown }) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <GuestPaymentResult />
    </MemoryRouter>,
  );
}

describe('GuestPaymentResult', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  it('reads the payment with the pass kept by this tab and offers the proof upload', async () => {
    saveGuestPass('intent-1', {
      pass: 'raw-pass',
      expiresAt: '2099-01-01T00:00:00Z',
      email: 'sofia@example.com',
      tickets: false,
      inbox: null,
    });
    const getPayment = vi.spyOn(DansshipAPI.guestCheckout, 'getPayment').mockResolvedValue({
      ok: true,
      status: 200,
      error: null,
      data: {
        id: 'intent-1',
        amount: 50000,
        currency: 'COP',
        purchase_type: 'event',
        reference_id: 'purchase-1',
        payment_method_type: PaymentMethod.TRANSFER,
        status: PaymentStatus.PENDING_MANUAL_REVIEW,
        proof_uploaded: false,
        expires_at: null,
        created_at: '2026-12-09T15:00:00Z',
      },
    } as never);

    renderAt('/eventos/pago-invitado?intentId=intent-1');

    expect(await screen.findByRole('button', { name: /Subir comprobante|comprobante/i })).toBeVisible();
    expect(getPayment).toHaveBeenCalledWith('intent-1', 'raw-pass');
    expect(screen.getByText('Revisa tu correo')).toBeVisible();
    expect(screen.getByText(/Te escribimos a sofia@example.com cuando aprobemos tu pago/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Crear mi cuenta' })).toBeVisible();
  });

  it('names the shared inbox of a ticket purchase', () => {
    saveGuestPass('intent-2', {
      pass: 'raw-pass',
      expiresAt: '2099-01-01T00:00:00Z',
      email: 'laura@example.com',
      tickets: true,
      inbox: 'casa@example.com',
    });
    vi.spyOn(DansshipAPI.guestCheckout, 'getPayment').mockReturnValue(
      new Promise(() => {
        // never resolves: only the copy matters here
      }),
    );

    renderAt('/eventos/pago-invitado?intentId=intent-2');

    expect(screen.getByText(/Las entradas sin correo propio llegan a casa@example.com/)).toBeVisible();
  });

  it('without a pass (another tab, or expired) points to the email', () => {
    const getPayment = vi.spyOn(DansshipAPI.guestCheckout, 'getPayment');

    renderAt('/eventos/pago-invitado?intentId=intent-9');

    expect(getPayment).not.toHaveBeenCalled();
    expect(screen.getByText(/crea tu cuenta con ese correo/)).toBeVisible();
  });

  it('confirms a free signup with the typed email', () => {
    renderAt({ pathname: '/eventos/pago-invitado', state: { email: 'sofia@example.com', free: true } });

    expect(screen.getByText('Te escribimos a sofia@example.com con la confirmación de tu inscripción.')).toBeVisible();
  });
});
