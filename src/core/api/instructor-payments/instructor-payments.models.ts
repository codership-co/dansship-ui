export type BankAccountType = 'savings' | 'checking' | 'bre_b';

export type PaymentType = 'hourly_classes' | 'fixed_amount' | 'extras_only';

export type PaymentDocumentKind = 'rut' | 'bank-certificate' | 'signature' | 'social-security';

/** Kinds uploaded once on the profile; the social security proof is uploaded per period. */
export type PaymentProfileFileKind = Exclude<PaymentDocumentKind, 'social-security'>;

export type PaymentDocumentStatus = 'issued' | 'confirmed' | 'disputed' | 'paid' | 'voided';

export type PaymentMonthStatus =
  | 'issued'
  | 'confirmed'
  | 'disputed'
  | 'paid'
  | 'available'
  | 'blocked'
  | 'in_progress'
  | 'nothing_pending';

export type PaymentDocumentContentType = 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';

export const PaymentDocumentContentTypes: Array<PaymentDocumentContentType> = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];

export const SignatureContentTypes: Array<Exclude<PaymentDocumentContentType, 'application/pdf'>> = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

export interface PaymentProfile {
  user_id: string;
  payment_type: PaymentType | null;
  has_rut: boolean;
  has_bank_certificate: boolean;
  has_signature: boolean;
  has_social_security: boolean;
  bank_name: string | null;
  account_type: BankAccountType | string | null;
  account_number: string | null;
  is_complete: boolean;
  missing_requirements: Array<string>;
  cuenta_de_cobro_enabled: boolean;
}

export interface PaymentProfileUpdatePayload {
  rut_file_key?: string | null;
  bank_certificate_file_key?: string | null;
  signature_file_key?: string | null;
  bank_name?: string | null;
  account_type?: BankAccountType | null;
  account_number?: string | null;
}

export interface PaymentDocumentLineItem {
  scheduled_class_id: string;
  class_date: string;
  class_name: string;
  hours: number;
}

export interface PaymentCalculationComponent {
  payment_type: string;
  assignment_id?: string;
  assignment_start_date?: string;
  assignment_end_date?: string | null;
  covered_start?: string;
  covered_end?: string;
  monthly_amount?: string;
  hourly_rate?: string;
  days_covered?: number;
  days_in_month?: number;
  hours?: string;
  subtotal?: string;
}

export interface PaymentCalculationSnapshot {
  version?: number;
  days_in_month?: number;
  components?: Array<PaymentCalculationComponent>;
}

export interface PaymentDocumentBreakdown {
  service_value: number;
  advances_discounted: number;
  advance_remainder: number;
  net: number;
  extras: Array<{
    concept: string;
    period_year: number;
    period_month: number;
    amount: number;
    event_name: string | null;
  }>;
  advances: Array<{ payment_date: string; note: string | null; amount: number }>;
}

export interface PaymentDocument {
  id: string;
  user_id: string;
  period_year: number;
  period_month: number;
  /** 0 is a whole-month cuenta; its covered days are null. */
  cut_number: number;
  covered_start: string | null;
  covered_end: string | null;
  payment_type: PaymentType | string;
  status: PaymentDocumentStatus | string;
  issued_at: string;
  issued_by_user_id: string | null;
  hourly_rate_snapshot: number | null;
  total_hours: number;
  total_amount: number;
  instructor_full_name_snapshot: string;
  document_type_snapshot: string;
  document_value_snapshot: string;
  bank_name_snapshot: string;
  account_type_snapshot: string;
  account_number_snapshot: string;
  line_items: Array<PaymentDocumentLineItem>;
  amount_in_words_snapshot: string;
  calculation_snapshot?: PaymentCalculationSnapshot | null;
  breakdown?: PaymentDocumentBreakdown | null;
  confirmed_at?: string | null;
  confirmed_by_user_id?: string | null;
  disputed_at?: string | null;
  disputed_by_user_id?: string | null;
  dispute_reason?: string | null;
  paid_at?: string | null;
  paid_by_user_id?: string | null;
  payment_receipt_file_key?: string | null;
  voided_at: string | null;
  voided_by_user_id: string | null;
  void_reason: string | null;
  created_at: string;
}

export interface SocialSecurityPeriodStatus {
  year: number;
  month: number;
  required: boolean;
  uploaded: boolean;
  proof_year: number;
  proof_month: number;
}

export type PaymentMonthCutState = 'upcoming' | 'available' | 'waiting' | 'issued' | 'nothing_to_bill';

export interface PaymentMonthCut {
  number: number;
  start_date: string;
  end_date: string;
  available_from: string;
  state: PaymentMonthCutState;
  /** Only for a `waiting` cut: the earlier cut that holds it, and what is pending there. */
  waiting_for: 'generate' | 'confirm' | 'dispute' | null;
  waiting_cut: number | null;
}

export interface PaymentMonthSummary {
  year: number;
  month: number;
  status: PaymentMonthStatus;
  missing_requirements: Array<string>;
  social_security: SocialSecurityPeriodStatus | null;
  issued_document: PaymentDocument | null;
  documents: Array<PaymentDocument>;
  /** Sum of the cuentas that are not voided. Null without any. */
  total_amount: number | null;
  can_generate: boolean;
  /** Empty when the month has one cuenta. */
  cuts: Array<PaymentMonthCut>;
}

export interface PaymentDocumentListResponse {
  profile: PaymentProfile;
  months: Array<PaymentMonthSummary>;
  /** Periods the team currently asks the planilla for. Empty: the person sees no planilla section. */
  social_security_requests: Array<SocialSecurityPeriodStatus>;
}

export interface GeneratePaymentDocumentPayload {
  year: number;
  month: number;
}

export interface AdminPaymentDocumentsResponse {
  profile: PaymentProfile;
  documents: Array<PaymentDocument>;
  payable_document_id: string | null;
  social_security_periods: Array<SocialSecurityPeriodStatus>;
}

function toNumber(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;

  if (typeof value === 'number') return value;

  return Number(value) || 0;
}

function toNullableNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;

  return toNumber(value);
}

function normalizeBreakdown(breakdown: PaymentDocumentBreakdown | null | undefined): PaymentDocumentBreakdown | null {
  if (!breakdown) return null;

  return {
    service_value: toNumber(breakdown.service_value),
    advances_discounted: toNumber(breakdown.advances_discounted),
    advance_remainder: toNumber(breakdown.advance_remainder),
    net: toNumber(breakdown.net),
    extras: (breakdown.extras ?? []).map(extra => ({ ...extra, amount: toNumber(extra.amount) })),
    advances: (breakdown.advances ?? []).map(advance => ({ ...advance, amount: toNumber(advance.amount) })),
  };
}

function normalizeDocument(document: PaymentDocument): PaymentDocument {
  return {
    ...document,
    cut_number: document.cut_number ?? 0,
    covered_start: document.covered_start ?? null,
    covered_end: document.covered_end ?? null,
    breakdown: normalizeBreakdown(document.breakdown),
    hourly_rate_snapshot: toNullableNumber(document.hourly_rate_snapshot as unknown as string),
    total_hours: toNumber(document.total_hours as unknown as string),
    total_amount: toNumber(document.total_amount as unknown as string),
    line_items: (document.line_items ?? []).map(item => ({
      ...item,
      hours: toNumber(item.hours as unknown as string),
    })),
  };
}

export function normalizePaymentDocumentList(data: PaymentDocumentListResponse): PaymentDocumentListResponse {
  return {
    ...data,
    social_security_requests: (data.social_security_requests ?? []).filter(request => request.required),
    months: (data.months ?? []).map(month => ({
      ...month,
      missing_requirements: month.missing_requirements ?? [],
      social_security: month.social_security ?? null,
      issued_document: month.issued_document ? normalizeDocument(month.issued_document) : null,
      documents: (month.documents ?? []).map(normalizeDocument),
      total_amount:
        month.total_amount === null || month.total_amount === undefined ? null : toNumber(month.total_amount),
      can_generate: month.can_generate ?? false,
      cuts: month.cuts ?? [],
    })),
  };
}

export function normalizeAdminPaymentDocuments(data: AdminPaymentDocumentsResponse): AdminPaymentDocumentsResponse {
  return {
    ...data,
    documents: (data.documents ?? []).map(normalizeDocument),
    social_security_periods: data.social_security_periods ?? [],
  };
}

export function normalizeGeneratedDocument(data: PaymentDocument): PaymentDocument {
  return normalizeDocument(data);
}

export type PaymentAssignmentState = 'active' | 'scheduled' | 'ended';

export interface PaymentAssignment {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  payment_type: PaymentType;
  amount: number | null;
  start_date: string;
  end_date: string | null;
  state: PaymentAssignmentState;
  created_at: string;
  updated_at: string;
}

export interface PaymentAssignmentListResponse {
  items: Array<PaymentAssignment>;
}

export interface CreatePaymentAssignmentPayload {
  user_id: string;
  payment_type: PaymentType;
  amount: number | null;
  start_date: string;
  end_date: string | null;
}

export interface UpdatePaymentAssignmentPayload {
  payment_type: PaymentType;
  amount: number | null;
  start_date: string;
  end_date: string | null;
}

export function normalizePaymentAssignment(data: PaymentAssignment): PaymentAssignment {
  return {
    ...data,
    amount: toNullableNumber(data.amount as unknown as string),
  };
}

export function normalizePaymentAssignmentList(data: PaymentAssignmentListResponse): PaymentAssignmentListResponse {
  return {
    items: (data.items ?? []).map(normalizePaymentAssignment),
  };
}

export type PayrollDateField = 'issued' | 'paid';

export interface PayrollQuery {
  q?: string;
  status?: PaymentDocumentStatus;
  date_field: PayrollDateField;
  from?: string;
  to?: string;
}

export interface PayrollDocument {
  id: string;
  user_id: string;
  full_name: string;
  email: string | null;
  payment_type: PaymentType | 'mixed' | string;
  period_year: number;
  period_month: number;
  cut_number: number;
  covered_start: string | null;
  covered_end: string | null;
  status: PaymentDocumentStatus | string;
  total_amount: number;
  service_value: number;
  advances_discounted: number;
  advance_remainder: number;
  paid_amount: number | null;
  issued_at: string;
  paid_at: string | null;
  has_receipt: boolean;
}

export interface PayrollDocumentsPage {
  items: Array<PayrollDocument>;
  total: number;
  page: number;
  page_size: number;
}

export function normalizePayrollDocumentsPage(data: PayrollDocumentsPage): PayrollDocumentsPage {
  return {
    ...data,
    items: (data.items ?? []).map(item => ({
      ...item,
      cut_number: item.cut_number ?? 0,
      covered_start: item.covered_start ?? null,
      covered_end: item.covered_end ?? null,
      total_amount: toNumber(item.total_amount),
      service_value: toNumber(item.service_value),
      advances_discounted: toNumber(item.advances_discounted),
      advance_remainder: toNumber(item.advance_remainder),
      paid_amount: toNullableNumber(item.paid_amount),
    })),
  };
}

export interface PayrollSummary {
  paid_amount: number;
  paid_count: number;
  pending_amount: number;
  pending_count: number;
  total_count: number;
}

export type PendingCuentaReason = 'not_generated' | 'missing_documents' | 'waiting_previous_cut' | 'review_assignment';

/** A cuenta de cobro that is open, has something to bill and nobody generated. */
export interface PendingCuenta {
  user_id: string;
  full_name: string;
  email: string | null;
  phone_country_code: string | null;
  phone_number: string | null;
  /** A deactivated user is still owed the money, but cannot sign in to generate it. */
  user_is_active: boolean;
  payment_type: string;
  period_year: number;
  period_month: number;
  /** 0 is the whole month */
  cut_number: number;
  covered_start: string | null;
  covered_end: string | null;
  available_from: string;
  reason: PendingCuentaReason;
  missing_requirements: Array<string>;
  waiting_for: 'generate' | 'confirm' | 'dispute' | null;
  waiting_cut: number | null;
  /** Null when the team must fix the assignments first. */
  estimated_amount: number | null;
}

export interface PendingCuentasQuery {
  q?: string;
  year?: number;
  month?: number;
  reason?: PendingCuentaReason;
}

export interface PendingCuentasResponse {
  items: Array<PendingCuenta>;
  /** Sum of the rows returned. */
  total_estimated_amount: number;
  /** Every period with a pending cuenta, newest first, whatever the filters. */
  periods: Array<{ year: number; month: number }>;
}

export function normalizePendingCuentas(data: PendingCuentasResponse): PendingCuentasResponse {
  return {
    items: (data.items ?? []).map(item => ({
      ...item,
      estimated_amount: item.estimated_amount === null ? null : toNumber(item.estimated_amount),
    })),
    total_estimated_amount: toNumber(data.total_estimated_amount),
    periods: data.periods ?? [],
  };
}

export interface MonthCut {
  number: number;
  start_date: string;
  end_date: string;
  available_from: string;
}

/** How a month is split in cuentas de cobro. */
export interface MonthCuts {
  year: number;
  month: number;
  /** Someone already has a cuenta: the days are frozen and only the opening dates move. */
  has_documents: boolean;
  cuts: Array<MonthCut>;
}

export interface MonthCutsListResponse {
  months: Array<MonthCuts>;
}

export interface SaveMonthCutsPayload {
  cuts: Array<Omit<MonthCut, 'number'>>;
}

export type PayrollAdjustmentType = 'extra' | 'advance';

export type PayrollAdjustmentStatus = 'pending' | 'applied';

export interface PayrollAdjustmentQuery {
  q?: string;
  type?: PayrollAdjustmentType;
  status?: PayrollAdjustmentStatus;
  /** YYYY-MM */
  month?: string;
}

export interface PayrollAdjustment {
  id: string;
  type: PayrollAdjustmentType;
  user_id: string;
  full_name: string;
  email: string | null;
  concept: string | null;
  note: string | null;
  event_id: string | null;
  event_name: string | null;
  period_year: number | null;
  period_month: number | null;
  passes_to_year: number | null;
  passes_to_month: number | null;
  payment_date: string | null;
  amount: number;
  discounted: number;
  balance: number;
  status: PayrollAdjustmentStatus;
  document_id: string | null;
  can_edit: boolean;
  created_at: string;
}

export interface PayrollAdjustmentsSummary {
  pending_extras_amount: number;
  pending_extras_count: number;
  advances_balance_amount: number;
  advances_balance_count: number;
}

export interface PayrollAdjustmentsPage {
  items: Array<PayrollAdjustment>;
  total: number;
  page: number;
  page_size: number;
  summary: PayrollAdjustmentsSummary;
}

export interface AdjustmentEligibility {
  has_active_assignment: boolean;
  month_has_document: boolean;
}

export interface AdjustmentEventOption {
  id: string;
  name: string;
}

export interface ExtraPayload {
  period_year: number;
  period_month: number;
  concept: string;
  amount: number;
  event_id: string | null;
}

export interface CreateExtraPayload extends ExtraPayload {
  user_id: string;
}

export interface AdvancePayload {
  amount: number;
  payment_date: string;
  note: string | null;
}

export interface CreateAdvancePayload extends AdvancePayload {
  user_id: string;
}

export function normalizePayrollAdjustment(item: PayrollAdjustment): PayrollAdjustment {
  return {
    ...item,
    amount: toNumber(item.amount),
    discounted: toNumber(item.discounted),
    balance: toNumber(item.balance),
  };
}

export function normalizePayrollAdjustmentsPage(data: PayrollAdjustmentsPage): PayrollAdjustmentsPage {
  return {
    ...data,
    items: (data.items ?? []).map(normalizePayrollAdjustment),
    summary: {
      ...data.summary,
      pending_extras_amount: toNumber(data.summary?.pending_extras_amount),
      advances_balance_amount: toNumber(data.summary?.advances_balance_amount),
    },
  };
}
