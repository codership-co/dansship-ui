import { describe, expect, it } from 'vitest';

import { paymentAttemptCardLabel, paymentBreakdown, paymentMethodLabelKey } from './payments';

describe('paymentMethodLabelKey', () => {
  it('uses the namespaced i18n key so the label is translated', () => {
    expect(paymentMethodLabelKey('card')).toBe('payments:method.card');
  });
});

describe('paymentBreakdown', () => {
  it('shows the tax saved with the payment', () => {
    expect(paymentBreakdown({ base_amount: 50420.17, tax_amount: 9579.83, wallet_amount_applied: 0 })).toEqual([
      { labelKey: 'payments:subtotal', amount: 50420.17 },
      { labelKey: 'payments:iva', amount: 9579.83 },
    ]);
  });

  it('adds the wallet part when the wallet paid some of it', () => {
    expect(
      paymentBreakdown({ base_amount: 50420.17, tax_amount: 9579.83, wallet_amount_applied: 20000 }),
    ).toContainEqual({ labelKey: 'payments:walletApplied', amount: 20000 });
  });

  it('keeps a zero tax and hides what was never saved', () => {
    expect(paymentBreakdown({ base_amount: 60000, tax_amount: 0 })).toHaveLength(2);
    expect(paymentBreakdown({ base_amount: null, tax_amount: null })).toEqual([]);
  });
});

describe('paymentAttemptCardLabel', () => {
  it('joins brand and masked pan', () => {
    expect(paymentAttemptCardLabel({ card_brand: 'VISA', masked_pan: '**** 5051' })).toBe('VISA **** 5051');
  });

  it('works with only one of the two', () => {
    expect(paymentAttemptCardLabel({ card_brand: 'VISA' })).toBe('VISA');
    expect(paymentAttemptCardLabel({ masked_pan: '**** 1369' })).toBe('**** 1369');
  });

  it('returns null when there is no card data', () => {
    expect(paymentAttemptCardLabel({ card_brand: null, masked_pan: null })).toBeNull();
  });
});
