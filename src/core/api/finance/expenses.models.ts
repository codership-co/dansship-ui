export interface ExpenseType {
  id: string;
  name: string;
  is_active: boolean;
}

export interface NamedOption {
  id: string;
  name: string;
}

export interface ExpenseOptions {
  /** First and last Bogotá day (YYYY-MM-DD) money can go out. */
  starts_on: string;
  today: string;
  types: Array<ExpenseType>;
  events: Array<NamedOption>;
  /** Who can have paid with their own money. */
  payers: Array<NamedOption>;
}

export type PayeeAccountType = 'savings' | 'checking' | 'bre_b';

export interface BankAccount {
  account_type: PayeeAccountType;
  account_number: string;
  /** Empty for a Bre-B key. */
  bank_name: string | null;
}

export interface Payee {
  kind: 'person' | 'company';
  id: string;
  name: string;
  email: string | null;
  document_type: string | null;
  document_number: string | null;
  bank_name: string | null;
  account_type: PayeeAccountType | null;
  account_number: string | null;
  has_rut: boolean;
  has_bank_certificate: boolean;
  /** False when the person has their own account: only what is missing can be added. */
  is_editable: boolean;
  /** Their account was changed from a link and finance has not confirmed it with them. */
  account_change_id: string | null;
}

export interface PersonPayeeData {
  full_name: string;
  document_type: string;
  document_number: string;
  bank_account: BankAccount;
  rut_file_key?: string;
  bank_certificate_file_key?: string;
}

export interface PersonPayeeCreate extends PersonPayeeData {
  email: string;
  terms_accepted: boolean;
}

export interface CompanyPayeeInput {
  name: string;
  nit: string;
  bank_account: BankAccount | null;
}

export interface ExpensePaymentPayload {
  idempotency_key: string;
  /** Empty when Dansship paid. */
  paid_by_user_id: string | null;
  paid_on: string;
  amount: string;
  receipt_file_key: string;
}

export interface ExpensePayload {
  /** One per form, so sending it twice registers it once. */
  idempotency_key: string;
  user_id: string | null;
  company_id: string | null;
  expense_type_id: string;
  event_id: string | null;
  description: string;
  amount: string;
  due_on: string | null;
  support_file_key?: string;
  /** Only when it was already paid, in full or in part. */
  payment?: ExpensePaymentPayload;
}

export type ExpenseState = 'owed' | 'overdue' | 'to_reimburse' | 'paid' | 'voided';
export type ExpenseStateFilter = ExpenseState | 'missing_support';

export interface ExpenseItem {
  kind: 'expense';
  id: string;
  payee_name: string;
  payee_document: string | null;
  expense_type_name: string;
  event_name: string | null;
  description: string;
  amount: number;
  paid_amount: number;
  state: ExpenseState;
  missing_support: boolean;
  /** Days are Bogotá calendar days (YYYY-MM-DD). */
  listed_on: string;
  due_on: string | null;
  /** Something is owed and the account changed without being confirmed. */
  has_account_change: boolean;
}

/** Money paid in Nómina, read-only. */
export interface PayrollExpenseItem {
  kind: 'payroll';
  id: string;
  concept: 'advance' | 'cuenta';
  payee_name: string;
  period_year: number | null;
  period_month: number | null;
  amount: number;
  listed_on: string;
}

export type ExpenseRow = ExpenseItem | PayrollExpenseItem;

export interface ExpenseSummary {
  owed: number;
  owed_count: number;
  overdue_count: number;
  to_reimburse: number;
  to_reimburse_count: number;
  /** Money that went out with the filters, ignoring the state. */
  spent: number;
}

export interface ExpensePage {
  items: Array<ExpenseRow>;
  total: number;
  page: number;
  page_size: number;
  summary: ExpenseSummary;
}

export interface ExpensePayment {
  id: string;
  amount: number;
  paid_on: string;
  paid_by: NamedOption | null;
  is_to_reimburse: boolean;
  reimbursed_on: string | null;
  voided_at: string | null;
  void_reason: string | null;
}

export type CuentaState = 'sent' | 'expired' | 'locked' | 'signed' | 'disagreed';

/** The last link sent to sign the cuenta de cobro of an expense. */
export interface ExpenseCuenta {
  id: string;
  state: CuentaState;
  expires_at: string;
  closed_at: string | null;
  disagree_reason: string | null;
}

export interface CuentaLink {
  /** Only when it is not emailed, and only this once. */
  url: string | null;
  sent_to: string | null;
  expires_at: string;
}

export interface ExpenseDetail extends ExpenseItem {
  payee: Payee;
  remaining: number;
  void_reason: string | null;
  payments: Array<ExpensePayment>;
  cuenta: ExpenseCuenta | null;
}

export interface ExpenseQuery {
  q?: string;
  state?: ExpenseStateFilter;
  expense_type_id?: string;
  only_payroll?: boolean;
  event_id?: string;
  /** YYYY-MM */
  month?: string;
}
