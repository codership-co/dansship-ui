import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AdminPaymentPricingBreakdown } from './admin-payment-pricing-breakdown';

import '@core/i18n';

import type { PaymentIntent } from '@core/api';

const intent = (overrides: Partial<PaymentIntent> = {}) =>
  ({
    amount: 121000,
    currency: 'COP',
    wallet_amount_applied: 40000,
    purchase_total: 161000,
    original_price: 230000,
    discount_amount: 69000,
    metadata: {},
    ...overrides,
  }) as PaymentIntent;

describe('AdminPaymentPricingBreakdown', () => {
  afterEach(cleanup);

  it('shows the amounts of the API', () => {
    render(<AdminPaymentPricingBreakdown intent={intent()} />);

    for (const amount of [/230\.000/, /69\.000/, /161\.000/, /40\.000/, /121\.000/]) {
      expect(screen.getByText(amount)).toBeVisible();
    }
  });

  it('leaves out what the payment does not have', () => {
    render(
      <AdminPaymentPricingBreakdown
        intent={intent({ wallet_amount_applied: 0, original_price: null, discount_amount: null })}
      />,
    );

    expect(screen.getByText(/121\.000/)).toBeVisible();
    expect(screen.queryByText(/161\.000/)).toBeNull();
    expect(screen.queryByText(/69\.000/)).toBeNull();
  });
});
