import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type ComponentProps, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RecoveryCheckoutModal } from '@components/modules/class-recovery/recovery-checkout-modal';
import { EventoCheckoutModal } from '@components/modules/eventos/evento-checkout-modal';
import { SignupCheckoutModal } from '@components/modules/eventos/signup-checkout-modal';
import { EventInstallmentActions } from '@components/modules/my-bookings/event-installment-actions';
import { SignupPayActions } from '@components/modules/my-bookings/signup-pay-actions';
import { CheckoutModal } from '@components/modules/payments/checkout-modal';
import { StudioRentalBookingWizard } from '@components/modules/studio-rental/studio-rental-booking-wizard';
import { CampaignHoldProvider, useAreCampaignsOnHold } from '@contexts';

// Only the window matters here, not what is inside it.
vi.mock('polpo/components', async importOriginal => ({
  ...(await importOriginal<typeof import('polpo/components')>()),
  ActionModal: () => null,
}));

vi.mock('@components/forms/checkout-payment-proof-form', () => ({
  CheckoutPaymentProofForm: ({ onClose }: { onClose: () => void }) => <button onClick={onClose}>leave payment</button>,
}));

function HoldState() {
  return <p data-testid='hold'>{String(useAreCampaignsOnHold())}</p>;
}

const anything = {} as never;
const signup = {} as ComponentProps<typeof SignupCheckoutModal>;
const noop = () => undefined;

const paymentWindows: Array<[string, (isOpen: boolean) => ReactNode]> = [
  ['plans', isOpen => <CheckoutModal isOpen={isOpen} onClose={noop} plan={anything} />],
  ['events', isOpen => <EventoCheckoutModal isOpen={isOpen} onClose={noop} landing={anything} />],
  ['event signups', isOpen => <SignupCheckoutModal {...signup} isOpen={isOpen} onClose={noop} />],
  [
    'class recovery',
    isOpen => (
      <RecoveryCheckoutModal isOpen={isOpen} onClose={noop} onSubmitted={noop} selection={anything} groups={anything} />
    ),
  ],
  [
    'studio rental',
    isOpen => <StudioRentalBookingWizard isOpen={isOpen} onClose={noop} space={anything} rules={anything} />,
  ],
];

const paymentForms: Array<[string, ReactNode]> = [
  [
    'event signup',
    <SignupPayActions
      key='signup'
      row={
        {
          pay_action: 'pay',
          installments: [],
          next_payment: { sequences: [], amount: '1000' },
        } as unknown as ComponentProps<typeof SignupPayActions>['row']
      }
    />,
  ],
  [
    'event installment',
    <EventInstallmentActions
      key='installment'
      tone='card'
      registration={
        {
          id: 'r1',
          installments: [{ sequence: 1, amount: '1000', due_date: '2026-12-20', status: 'pending' }],
          installment_payment_options: [{ sequences: [1], amount: '1000' }],
        } as unknown as ComponentProps<typeof EventInstallmentActions>['registration']
      }
    />,
  ],
];

describe('payment windows', () => {
  afterEach(cleanup);

  it.each(paymentForms)('%s in Mis reservas: the entry pop-ups wait only while paying', (_name, paymentForm) => {
    render(
      <MemoryRouter>
        <CampaignHoldProvider>
          <HoldState />
          {paymentForm}
        </CampaignHoldProvider>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('hold').textContent).toBe('false');

    fireEvent.click(screen.getByRole('button'));

    expect(screen.getByTestId('hold').textContent).toBe('true');

    fireEvent.click(screen.getByText('leave payment'));

    expect(screen.getByTestId('hold').textContent).toBe('false');
  });

  it.each(paymentWindows)('%s: the entry pop-ups wait only while it is open', (_name, paymentWindow) => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: noop, removeEventListener: noop }));

    const screenWith = (isOpen: boolean) => (
      <MemoryRouter>
        <CampaignHoldProvider>
          <HoldState />
          {paymentWindow(isOpen)}
        </CampaignHoldProvider>
      </MemoryRouter>
    );
    const { rerender } = render(screenWith(true));

    expect(screen.getByTestId('hold').textContent).toBe('true');

    rerender(screenWith(false));

    expect(screen.getByTestId('hold').textContent).toBe('false');
  });
});
