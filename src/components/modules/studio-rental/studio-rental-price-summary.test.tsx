import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { StudioRentalPriceSummary } from './studio-rental-price-summary';

import '@core/i18n';
import { formatPrice } from '@helpers';

import type { PaymentPreviewMappedResponse } from '@core/api';

const DUE_NOW = 'A pagar ahora';
const BALANCE = 'Saldo restante';

const preview = (overrides: Partial<PaymentPreviewMappedResponse> = {}) =>
  ({
    base_amount: 84034,
    tax_amount: 15966,
    final_price: 100000,
    amount_to_charge: 50000,
    wallet_amount_applied: 0,
    deposit_amount: 50000,
    balance_amount: 50000,
    ...overrides,
  }) as PaymentPreviewMappedResponse;

/** The shown line that starts with the label, or undefined. */
const lineOf = (label: string) =>
  [...document.querySelectorAll('p')].map(line => line.textContent ?? '').find(text => text.startsWith(label));

describe('StudioRentalPriceSummary', () => {
  afterEach(cleanup);

  it('shows nothing due now when the wallet covers the whole deposit', () => {
    render(
      <StudioRentalPriceSummary
        preview={preview({ amount_to_charge: 0, wallet_amount_applied: 50000 })}
        paymentOption='fifty_fifty'
      />,
    );

    expect(lineOf(DUE_NOW)).toBe(`${DUE_NOW}: ${formatPrice(0, 'COP')}`);
    expect(lineOf(BALANCE)).toBe(`${BALANCE}: ${formatPrice(50000, 'COP')}`);
  });

  it('shows the balance the API sent, not half of the price', () => {
    render(<StudioRentalPriceSummary preview={preview({ balance_amount: 49000 })} paymentOption='fifty_fifty' />);

    expect(lineOf(BALANCE)).toBe(`${BALANCE}: ${formatPrice(49000, 'COP')}`);
  });

  it('leaves the balance out when the API does not send it', () => {
    render(<StudioRentalPriceSummary preview={preview({ balance_amount: null })} paymentOption='fifty_fifty' />);

    expect(lineOf(DUE_NOW)).toBe(`${DUE_NOW}: ${formatPrice(50000, 'COP')}`);
    expect(lineOf(BALANCE)).toBeUndefined();
  });

  it('shows only what is due now for a full payment', () => {
    render(<StudioRentalPriceSummary preview={preview({ amount_to_charge: 100000 })} paymentOption='full' />);

    expect(lineOf(DUE_NOW)).toBe(`${DUE_NOW}: ${formatPrice(100000, 'COP')}`);
    expect(lineOf(BALANCE)).toBeUndefined();
  });
});
