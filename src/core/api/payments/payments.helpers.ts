import { normalizeBillablePayment } from '../electronic-invoices/electronic-invoices.models';

import type {
  AdminPaymentsPage,
  BoldCheckoutConfig,
  PaymentIntent,
  PaymentIntentDetail,
  PromotionPreview,
  PromotionPreviewMapped,
} from './payments.models';

export function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;

  if (typeof value === 'string') {
    const parsed = Number(value);

    if (Number.isFinite(parsed)) return parsed;
  }

  return fallback;
}

export function mapAppliedDiscounts(
  discounts:
    | Array<{
        code: string;
        name: string;
        type: string;
        value: string | number;
        calculated_amount: string | number;
        label_key?: string | null;
      }>
    | null
    | undefined,
) {
  return (discounts ?? []).map(item => ({
    code: item.code,
    name: item.name,
    type: item.type,
    value: toNumber(item.value),
    calculatedAmount: toNumber(item.calculated_amount),
    labelKey: item.label_key ?? null,
  }));
}

export function mapPromotionPreview(promotion: PromotionPreview | null | undefined): PromotionPreviewMapped | null {
  if (!promotion) {
    return null;
  }

  return {
    code: promotion.code,
    labelKey: promotion.label_key,
    discountPercentage: promotion.discount_percentage === null ? null : toNumber(promotion.discount_percentage),
    originalPrice: toNumber(promotion.original_price),
    promotionalPrice: toNumber(promotion.promotional_price),
    startRule: promotion.start_rule ?? null,
    ignoredInputs: promotion.ignored_inputs ?? [],
    terms: promotion.terms ?? null,
  };
}

function toOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number(value);

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return null;
}

export function normalizeIntent(intent: PaymentIntent): PaymentIntent {
  return {
    ...intent,
    amount: toNumber(intent.amount),
    wallet_amount_applied: toNumber(intent.wallet_amount_applied),
    tax_rate_percentage_snapshot: toOptionalNumber(intent.tax_rate_percentage_snapshot),
    tax_amount: toOptionalNumber(intent.tax_amount),
    base_amount: toOptionalNumber(intent.base_amount),
    purchase_total: toOptionalNumber(intent.purchase_total),
    original_price: toOptionalNumber(intent.original_price),
    discount_amount: toOptionalNumber(intent.discount_amount),
  };
}

export function normalizeAdminDetail(detail: PaymentIntentDetail): PaymentIntentDetail {
  return {
    ...detail,
    ...normalizeIntent(detail),
    billing: detail.billing ? normalizeBillablePayment(detail.billing) : null,
  };
}

export function normalizeAdminPage(data: AdminPaymentsPage): AdminPaymentsPage {
  return {
    ...data,
    items: (data.items ?? []).map(item =>
      item.kind === 'outside_refund'
        ? { ...item, amount: toNumber(item.amount) }
        : {
            ...item,
            ...normalizeIntent(item),
            billing: item.billing ? normalizeBillablePayment(item.billing) : null,
          },
    ),
    summary: {
      ...data.summary,
      review_amount: toNumber(data.summary?.review_amount),
      pending_invoice_amount: toOptionalNumber(data.summary?.pending_invoice_amount) ?? null,
      income: toOptionalNumber(data.summary?.income),
    },
  };
}

// BOLD

declare global {
  interface Window {
    BoldCheckout?: new (config: Record<string, string>) => {
      open: () => void;
    };
  }
}

const BOLD_SCRIPT_URL = 'https://checkout.bold.co/library/boldPaymentButton.js';

const BOLD_SCRIPT_TIMEOUT_MS = 20_000;

let boldScriptPromise: Promise<void> | null = null;

function parseMaybeJson(input?: string | null): Record<string, unknown> | undefined {
  if (!input) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(input) as Record<string, unknown>;

    return parsed;
  } catch {
    return undefined;
  }
}

function toBoldSdkConfig(config: BoldCheckoutConfig): Record<string, string> {
  const payload: Record<string, string> = {
    orderId: config.order_id,
    currency: config.currency,
    amount: config.amount,
    apiKey: config.api_key,
    integritySignature: config.integrity_signature,
    description: config.description,
    redirectionUrl: config.redirection_url,
    renderMode: config.render_mode,
  };

  if (config.tax) {
    payload.tax = config.tax;
  }

  if (config.customer_data) {
    const parsed = parseMaybeJson(config.customer_data);

    if (parsed) {
      payload.customerData = JSON.stringify(parsed);
    }
  }

  return payload;
}

export function ensureBoldCheckoutScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('WINDOW_UNAVAILABLE'));
  }

  if (window.BoldCheckout) {
    return Promise.resolve();
  }

  if (boldScriptPromise) {
    return boldScriptPromise;
  }

  boldScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${BOLD_SCRIPT_URL}"]`) as HTMLScriptElement | null;

    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('BOLD_SCRIPT_LOAD_FAILED')), { once: true });

      return;
    }

    const script = document.createElement('script');
    script.src = BOLD_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('BOLD_SCRIPT_LOAD_FAILED'));

    document.head.appendChild(script);
    // A script that never answers must not leave the checkout waiting forever.
    setTimeout(() => reject(new Error('BOLD_SCRIPT_LOAD_FAILED')), BOLD_SCRIPT_TIMEOUT_MS);
  });

  // A failed load must not block the next try: start over with a new script.
  boldScriptPromise.catch(() => {
    boldScriptPromise = null;
    document.querySelector(`script[src="${BOLD_SCRIPT_URL}"]`)?.remove();
  });

  return boldScriptPromise;
}

export async function openBoldEmbeddedCheckout(config: BoldCheckoutConfig): Promise<void> {
  await ensureBoldCheckoutScript();

  if (!window.BoldCheckout) {
    throw new Error('BOLD_SDK_NOT_AVAILABLE');
  }

  const checkout = new window.BoldCheckout(toBoldSdkConfig(config));
  checkout.open();
}
