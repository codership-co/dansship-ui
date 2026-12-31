export type BillingStatus = 'pending' | 'invoiced' | 'excluded';
export type InvoiceStatus = 'issued' | 'voided';
export type InvoiceExclusionKind = 'manual' | 'collaboration' | 'zero_amount' | 'not_a_sale' | 'cash';

export interface BillablePayment {
  payment_intent_id: string;
  /** Null for an income of someone without an account. */
  user_id: string | null;
  full_name: string;
  email: string | null;
  document_type: string | null;
  document_number: string | null;
  is_minor: boolean;
  default_buyer: {
    name: string;
    document_type: string | null;
    document_number: string | null;
    email: string | null;
    address: string | null;
  };
  paid_at: string;
  purchase_type: string;
  concept: string | null;
  payment_method: string;
  amount: number;
  wallet_amount: number;
  billing_status: BillingStatus;
  refunded_outside: boolean;
  exclusion_kind: InvoiceExclusionKind | null;
  exclusion_reason: string | null;
  invoice_id: string | null;
  invoice_number: string | null;
}

export interface BillablePaymentsPage {
  items: Array<BillablePayment>;
  total: number;
  page: number;
  page_size: number;
  summary: { pending_count: number; pending_amount: number };
}

export interface BillablePaymentsQuery {
  q?: string;
  status?: BillingStatus;
  /** YYYY-MM */
  month?: string;
  user_id?: string;
}

export interface ElectronicInvoiceItem {
  id: string;
  provider: string;
  number: string;
  issued_on: string;
  total: number;
  buyer_name: string;
  buyer_document_type: string;
  buyer_document_number: string;
  status: InvoiceStatus;
  payments_count: number;
}

export interface ElectronicInvoiceLine {
  payment_intent_id: string;
  paid_at: string;
  purchase_type: string;
  concept: string | null;
  amount: number;
  adjustment_note: string | null;
}

export interface ElectronicInvoice extends ElectronicInvoiceItem {
  cufe: string | null;
  buyer_email: string | null;
  buyer_address: string | null;
  note: string | null;
  void_reason: string | null;
  credit_note_number: string | null;
  voided_at: string | null;
  created_at: string;
  lines: Array<ElectronicInvoiceLine>;
}

export interface ElectronicInvoicesPage {
  items: Array<ElectronicInvoiceItem>;
  total: number;
  page: number;
  page_size: number;
}

export interface ElectronicInvoicesQuery {
  q?: string;
  status?: InvoiceStatus;
}

export interface CreateInvoicePayload {
  number: string;
  issued_on: string;
  cufe: string | null;
  note: string | null;
  buyer: {
    name: string;
    document_type: string;
    document_number: string;
    email: string | null;
    address: string | null;
  };
  lines: Array<{ payment_intent_id: string; amount: string; adjustment_note: string | null }>;
}

export interface VoidInvoicePayload {
  reason: string;
  credit_note_number: string;
}

// Decimals arrive as strings.
export function normalizeBillablePayment(item: BillablePayment): BillablePayment {
  return { ...item, amount: Number(item.amount), wallet_amount: Number(item.wallet_amount) };
}

export function normalizeBillablePaymentsPage(data: BillablePaymentsPage): BillablePaymentsPage {
  return {
    ...data,
    items: (data.items ?? []).map(normalizeBillablePayment),
    summary: { ...data.summary, pending_amount: Number(data.summary?.pending_amount ?? 0) },
  };
}

export function normalizeInvoicesPage(data: ElectronicInvoicesPage): ElectronicInvoicesPage {
  return { ...data, items: (data.items ?? []).map(item => ({ ...item, total: Number(item.total) })) };
}

export function normalizeInvoice(data: ElectronicInvoice): ElectronicInvoice {
  return {
    ...data,
    total: Number(data.total),
    lines: (data.lines ?? []).map(line => ({ ...line, amount: Number(line.amount) })),
  };
}
