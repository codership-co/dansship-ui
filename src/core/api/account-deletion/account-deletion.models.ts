/** Deleting the own account (ADR-096). Every figure and date comes from the API. */

export type AccountDeletionStatus = 'team_review' | 'pending_matters' | 'completed';

export type DeletionMatterCode =
  | 'team_account'
  | 'payment_in_review'
  | 'uninvoiced_payment'
  | 'event_refund'
  | 'upcoming_event'
  | 'upcoming_rental'
  | 'event_installments'
  | 'studio_rental';

/** Solved outside the system, so the admin confirms them; the API checks the others by itself. */
export const CONFIRMABLE_MATTERS: ReadonlyArray<DeletionMatterCode> = ['event_installments', 'studio_rental'];

export interface DeletionMatter {
  code: DeletionMatterCode;
  count: number;
  amount: string | null;
  /** Last day of an event or rental still to happen. */
  ends_on: string | null;
}

export interface AccountDeletionPreview {
  plans: Array<{ name: string; remaining_classes: number | null }>;
  points: number;
  medals: number;
  bookings: Array<{ class_name: string | null; start_time: string }>;
  unclaimed_gifts: number;
  wallet_balance: string;
  minors: Array<string>;
  matters: Array<DeletionMatter>;
  due_on: string | null;
  needs_team_review: boolean;
  masked_email: string;
  terms_path: string;
  /** A team account that already asked. */
  requested_at: string | null;
}

export interface DeletionCode {
  masked_email: string;
  expires_in_minutes: number;
}

export interface AccountDeletionConfirmPayload {
  code: string;
  terms_accepted: boolean;
}

export interface AccountDeletionResult {
  status: AccountDeletionStatus;
  matters: Array<DeletionMatter>;
  due_on: string | null;
}

export interface AccountDeletionCase {
  id: string;
  status: AccountDeletionStatus;
  full_name: string;
  /** Empty once the case is resolved. */
  email: string | null;
  phone: string | null;
  requested_at: string;
  due_on: string | null;
  is_overdue: boolean;
  matters: Array<DeletionMatter>;
  /** What was pending when the person asked. */
  initial_matters: Array<DeletionMatter>;
  completed_at: string | null;
  resolved_by_name: string | null;
  resolution_note: string | null;
}

export interface AccountDeletionReport {
  deleted_in_period: number;
  open_count: number;
  overdue_count: number;
  resolution_business_days: number;
  items: Array<AccountDeletionCase>;
  total: number;
}

export interface AccountDeletionFilters {
  is_resolved: boolean;
  from_date: string;
  to_date: string;
  limit: number;
  offset: number;
}

export interface AccountDeletionResolvePayload {
  note: string;
  confirmed_matters: Array<DeletionMatterCode>;
}
