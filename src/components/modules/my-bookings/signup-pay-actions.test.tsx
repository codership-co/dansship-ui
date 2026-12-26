import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SignupPayActions } from './signup-pay-actions';

import { DansshipAPI, type MyParticipationRow } from '@core/api';
import '@core/i18n';

const form = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }));

vi.mock('@contexts', () => ({ useHoldCampaigns: () => undefined }));
vi.mock('@components/forms/checkout-payment-proof-form', () => ({
  CheckoutPaymentProofForm: (props: Record<string, unknown>) => {
    form.props = props;

    return null;
  },
}));

const row = (overrides: Partial<MyParticipationRow> = {}) =>
  ({
    signup_id: 'signup-1',
    event_name: 'Recital',
    pay_action: 'pay',
    installments: [
      { sequence: 1, due_date: '2026-12-10', amount: '50000', status: 'overdue' },
      { sequence: 2, due_date: '2027-01-10', amount: '50000', status: 'pending' },
    ],
    next_payment: { sequences: [1], amount: '55000.00' },
    ...overrides,
  }) as MyParticipationRow;

describe('SignupPayActions', () => {
  afterEach(() => {
    cleanup();
    form.props = null;
    vi.restoreAllMocks();
  });

  it('charges the installments and the amount the API sent', async () => {
    const pay = vi
      .spyOn(DansshipAPI.participation, 'paySignupInstallments')
      .mockResolvedValue({ ok: true, data: { payment_intent_id: 'intent-1' } } as never);

    render(<SignupPayActions row={row()} />);
    fireEvent.click(screen.getByRole('button', { name: /^Pagar siguiente cuota · \$\s?55\.000/ }));

    expect(form.props).toMatchObject({ finalPrice: 55000, amountToCharge: 55000, summaryTitle: 'Recital' });
    expect(form.props?.hideSummary).toBeFalsy();
    await act(async () => (form.props?.onCreateIntent as () => Promise<unknown>)());
    expect(pay).toHaveBeenCalledWith('signup-1', [1]);
  });

  it('charges a whole signup with its amount, so the window asks for the proof', async () => {
    const pay = vi
      .spyOn(DansshipAPI.participation, 'paySignup')
      .mockResolvedValue({ ok: true, data: { payment_intent_id: 'intent-1' } } as never);

    render(<SignupPayActions row={row({ installments: [], next_payment: { sequences: [], amount: '80000.00' } })} />);
    fireEvent.click(screen.getByRole('button', { name: /^Pagar · \$\s?80\.000/ }));

    expect(form.props).toMatchObject({ finalPrice: 80000, amountToCharge: 80000 });
    await act(async () => (form.props?.onCreateIntent as () => Promise<unknown>)());
    expect(pay).toHaveBeenCalledWith('signup-1', 'transfer');
  });

  it.each([
    ['80000.00', 'Recibimos tu comprobante. Lo revisamos y te avisamos.'],
    ['0.00', 'Tu billetera cubrió el total. Tu inscripción quedó pagada.'],
  ])('says what happened after paying %s and reloads what is owed', (amount, message) => {
    const success = vi.spyOn(toast, 'success').mockReturnValue('');
    const onPaid = vi.fn();

    render(
      <SignupPayActions row={row({ installments: [], next_payment: { sequences: [], amount } })} onPaid={onPaid} />,
    );
    fireEvent.click(screen.getByRole('button'));
    act(() => (form.props?.onSubmit as () => void)());

    expect(success).toHaveBeenCalledWith(message);
    expect(onPaid).toHaveBeenCalledOnce();
  });

  it('offers no payment when the API sends none', () => {
    render(<SignupPayActions row={row({ next_payment: null })} />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});
