export function formatPrice(amount: number, currency: string): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Rows that explain how a payment adds up: the tax breakdown saved with it
 * (never recomputed here) and the wallet part. The tax covers the whole
 * purchase, so subtotal + tax = wallet part + amount paid.
 */
export function paymentBreakdown(intent: {
  base_amount?: number | null;
  tax_amount?: number | null;
  wallet_amount_applied?: number | null;
}): Array<{ labelKey: string; amount: number }> {
  return [
    { labelKey: 'payments:subtotal', amount: intent.base_amount },
    { labelKey: 'payments:iva', amount: intent.tax_amount },
    { labelKey: 'payments:walletApplied', amount: intent.wallet_amount_applied || null },
  ].filter((row): row is { labelKey: string; amount: number } => row.amount !== null && row.amount !== undefined);
}

export function paymentMethodLabelKey(method: string): string {
  return `payments:method.${method}`;
}

export function paymentAttemptCardLabel(attempt: {
  card_brand?: string | null;
  masked_pan?: string | null;
}): string | null {
  const parts = [attempt.card_brand, attempt.masked_pan].filter(Boolean);

  return parts.length > 0 ? parts.join(' ') : null;
}

function titleCase(value: string): string {
  return value
    .split('_')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function purchaseTypeLabel(type: string): string {
  return titleCase(type);
}

export function purchaseTypeLabelKey(type: string): string {
  return `payments:purchaseType.${type}`;
}

export function paymentPurchaseLabel(intent: {
  purchase_type: string;
  purchase_reference?: { human_identifier?: string | null; name?: string | null } | null;
  metadata?: Record<string, unknown> | null;
}): string {
  const reference =
    intent.purchase_reference?.human_identifier ??
    intent.purchase_reference?.name ??
    (typeof intent.metadata?.plan_name === 'string' ? intent.metadata.plan_name : null) ??
    (typeof intent.metadata?.name === 'string' ? intent.metadata.name : null);

  if (reference) {
    return reference;
  }

  return purchaseTypeLabel(intent.purchase_type);
}

export interface PartialFixedCoverage {
  startDay: number;
  endDay: number;
  month: number;
  year: string;
  daysCovered: number;
  daysInMonth: number;
}

export function partialFixedCoverage(document: {
  calculation_snapshot?: {
    components?: Array<{
      payment_type?: string;
      covered_start?: string;
      covered_end?: string;
      days_covered?: number;
      days_in_month?: number;
    }>;
  } | null;
}): PartialFixedCoverage | null {
  const fixed = document.calculation_snapshot?.components?.find(item => item.payment_type === 'fixed_amount');

  if (!fixed?.covered_start || !fixed.covered_end) return null;

  if (typeof fixed.days_covered !== 'number' || typeof fixed.days_in_month !== 'number') return null;

  if (Number(fixed.days_covered) >= Number(fixed.days_in_month)) return null;

  return {
    startDay: Number(fixed.covered_start.slice(8, 10)),
    endDay: Number(fixed.covered_end.slice(8, 10)),
    month: Number(fixed.covered_start.slice(5, 7)),
    year: fixed.covered_start.slice(0, 4),
    daysCovered: Number(fixed.days_covered),
    daysInMonth: Number(fixed.days_in_month),
  };
}

export interface CutDays {
  number: number;
  startDay: number;
  endDay: number;
  month: number;
  year: string;
}

/** The cut a cuenta de cobro bills, or null when it bills the whole month. */
export function documentCut(document: {
  cut_number: number;
  covered_start: string | null;
  covered_end: string | null;
}): CutDays | null {
  if (!document.cut_number || !document.covered_start || !document.covered_end) return null;

  return {
    number: document.cut_number,
    startDay: Number(document.covered_start.slice(8, 10)),
    endDay: Number(document.covered_end.slice(8, 10)),
    month: Number(document.covered_start.slice(5, 7)),
    year: document.covered_start.slice(0, 4),
  };
}
