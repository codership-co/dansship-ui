import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RecoveryCheckoutModal } from './recovery-checkout-modal';

import { DansshipAPI } from '@core/api';
import i18n from '@core/i18n';

const PREVIEW = {
  lines: [],
  classes_count: 1,
  total_amount: 20000,
  base_amount: 20000,
  tax_amount: 0,
  wallet_applied: 0,
  amount_to_charge: 20000,
  extension_days: 15,
};

function Where() {
  const { pathname, search } = useLocation();

  return <p data-testid='where'>{pathname + search}</p>;
}

async function pay() {
  const onClose = vi.fn();
  const onSubmitted = vi.fn();
  render(
    <MemoryRouter initialEntries={['/profile/recover']}>
      <RecoveryCheckoutModal
        isOpen
        selection={{ booking_ids: ['booking-1'], unused_credits: [] }}
        groups={[]}
        onClose={onClose}
        onSubmitted={onSubmitted}
      />
      <Where />
    </MemoryRouter>,
  );

  fireEvent.click(await screen.findByRole('button', { name: i18n.t('recovery:checkout.next') }));
  fireEvent.change(document.querySelector('input[type=file]')!, {
    target: { files: [new File(['proof'], 'comprobante.png', { type: 'image/png' })] },
  });
  fireEvent.click(screen.getByRole('checkbox'));

  const submit = screen.getByRole('button', { name: i18n.t('recovery:checkout.submit') });
  await waitFor(() => expect(submit).toBeEnabled());
  fireEvent.click(submit);
  await waitFor(() => expect(onSubmitted).toHaveBeenCalledTimes(1));

  return onClose;
}

describe('RecoveryCheckoutModal', () => {
  beforeEach(() => {
    // jsdom has no scrollTo, which the stepper calls on every step.
    Element.prototype.scrollTo = vi.fn() as never;
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:proof' }));
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const recovery = { id: 'recovery-1', status: 'pending', payment_intent_id: 'intent-1', usable_until: null };
    vi.spyOn(DansshipAPI.classRecovery, 'preview').mockResolvedValue({ ok: true, data: PREVIEW } as never);
    vi.spyOn(DansshipAPI.classRecovery, 'create').mockResolvedValue({ ok: true, data: recovery } as never);
    vi.spyOn(DansshipAPI.classRecovery, 'get').mockResolvedValue({ ok: true, data: recovery } as never);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows the result when the receipt was uploaded', async () => {
    vi.spyOn(DansshipAPI.payments, 'uploadProof').mockResolvedValue({ ok: true } as never);

    const onClose = await pay();

    expect(await screen.findByText(i18n.t('recovery:result.pending.title'))).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('where')).toHaveTextContent('/profile/recover');
  });

  it('opens the payment when the receipt failed, so it can be uploaded again', async () => {
    vi.spyOn(DansshipAPI.payments, 'uploadProof').mockRejectedValue(new Error('upload failed'));

    const onClose = await pay();

    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/payments/result?intentId=intent-1'));
    expect(onClose).toHaveBeenCalled();
    expect(DansshipAPI.classRecovery.create).toHaveBeenCalledTimes(1);
  });
});
