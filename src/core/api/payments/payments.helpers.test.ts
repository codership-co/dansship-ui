import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ensureBoldCheckoutScript,
  mapAppliedDiscounts,
  mapPromotionPreview,
  openBoldEmbeddedCheckout,
} from './payments.helpers';

describe('mapPromotionPreview', () => {
  it('maps the decimals of the preview and keeps the terms and ignored inputs', () => {
    const mapped = mapPromotionPreview({
      code: 'BLACK_FRIDAY_2026',
      label_key: 'subscriptions:discountBlackFriday',
      discount_percentage: '30.00',
      original_price: '230000.00',
      promotional_price: '161000.00',
      start_rule: 'on_approval',
      ignored_inputs: ['referral_code'],
      terms: {
        version_id: 'v2',
        version: 2,
        title: 'Black Friday 2026',
        file_url: 'https://cdn.example.com/terms.pdf',
      },
    });

    expect(mapped).toEqual({
      code: 'BLACK_FRIDAY_2026',
      labelKey: 'subscriptions:discountBlackFriday',
      discountPercentage: 30,
      originalPrice: 230000,
      promotionalPrice: 161000,
      startRule: 'on_approval',
      ignoredInputs: ['referral_code'],
      terms: {
        version_id: 'v2',
        version: 2,
        title: 'Black Friday 2026',
        file_url: 'https://cdn.example.com/terms.pdf',
      },
    });
  });

  it('keeps a missing discount (quarterly) as null and a missing promotion as null', () => {
    expect(
      mapPromotionPreview({
        code: 'X',
        label_key: 'k',
        discount_percentage: null,
        original_price: 1,
        promotional_price: 1,
        start_rule: 'on_approval',
        ignored_inputs: [],
        terms: null,
      })?.discountPercentage,
    ).toBeNull();
    expect(mapPromotionPreview(null)).toBeNull();
    expect(mapPromotionPreview(undefined)).toBeNull();
  });
});

describe('mapAppliedDiscounts', () => {
  it('carries the label key a promotion line brings and leaves the others without one', () => {
    const [promo, other] = mapAppliedDiscounts([
      { code: 'BF', name: 'BF', type: 'percentage_discount', value: '30', calculated_amount: '69000', label_key: 'k' },
      { code: 'FIRST_PLAN_PCT_10', name: 'x', type: 'percentage_discount', value: 10, calculated_amount: 1 },
    ]);

    expect(promo.labelKey).toBe('k');
    expect(promo.value).toBe(30);
    expect(other.labelKey).toBeNull();
  });
});

describe('openBoldEmbeddedCheckout', () => {
  const config = {
    order_id: 'intent-1',
    currency: 'COP',
    amount: '100000',
    api_key: 'key',
    integrity_signature: 'signature',
    description: 'Plan Mensual',
    redirection_url: 'https://example.test/result',
    render_mode: 'embedded' as const,
  };

  const openWith = async (tax?: string | null) => {
    const received: Array<Record<string, string>> = [];

    window.BoldCheckout = class {
      constructor(sdkConfig: Record<string, string>) {
        received.push(sdkConfig);
      }

      open = vi.fn();
    };

    await openBoldEmbeddedCheckout({ ...config, tax });

    return received[0];
  };

  afterEach(() => {
    delete window.BoldCheckout;
  });

  it('sends the tax without changing the amount', async () => {
    expect(await openWith('vat-19')).toMatchObject({
      tax: 'vat-19',
      amount: '100000',
    });
  });

  it('leaves the tax out when the sale has none', async () => {
    expect(await openWith(null)).not.toHaveProperty('tax');
    expect(await openWith()).not.toHaveProperty('tax');
  });
});

describe('ensureBoldCheckoutScript', () => {
  const script = () => document.querySelector<HTMLScriptElement>('script[src*="boldPaymentButton"]');

  it('loads the script again after a failed try', async () => {
    const failed = ensureBoldCheckoutScript();
    const firstScript = script();

    firstScript?.dispatchEvent(new Event('error'));
    await expect(failed).rejects.toThrow('BOLD_SCRIPT_LOAD_FAILED');

    const retried = ensureBoldCheckoutScript();

    expect(script()).not.toBe(firstScript);
    script()?.dispatchEvent(new Event('load'));
    await expect(retried).resolves.toBeUndefined();
  });
});
