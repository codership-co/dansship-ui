export interface GiftClaimPolicy {
  claim_days: number;
  refund_to_wallet: boolean;
}

/** Promotion open right now for a plan. Prices are for the monthly mode; the server decides everything. */
export interface PlanPromotion {
  code: string;
  label_key: string;
  discount_percentage: number;
  discount_modes: Array<string>;
  original_price: number;
  promotional_price: number;
  start_rule: string;
  terms_required: boolean;
  /** Fixed last Bogotá day (YYYY-MM-DD) of a plan bought with the discount, for oneself or as a gift. Null: own validity. */
  expires_on?: string | null;
}

export interface PublicPlan {
  id: string;
  name: string;
  description?: string;
  price: number;
  currency: string;
  classes_included: number | null;
  validity_days: number;
  features?: Array<string>;
  is_recommended?: boolean;
  recommended_order?: number | null;
  promotion?: PlanPromotion | null;
  gift_claim?: { monthly: GiftClaimPolicy; quarterly: GiftClaimPolicy };
}

export interface DiscountValidationResponse {
  is_valid: boolean;
  type?: 'percentage' | 'fixed_amount';
  value?: number;
  message?: string;
}

export interface PurchaseSubscriptionPayload {
  plan_id: string;
  discount_code?: string;
  start_date?: string;
}

export interface ExtendSubscriptionPayload {
  days: number;
  reason: string;
}

export type SubscriptionStatus = 'pending_payment' | 'active' | 'frozen' | 'expired' | 'canceled' | 'completed';

export interface SubscriptionSummary {
  total_remaining_classes: number;
  total_bonus_classes?: number;
  active_count: number;
  next_expiration: string | null;
  trial_eligible?: boolean;
  frozen_count?: number;
  frozen_remaining_classes?: number;
}

export interface FreezeBookingConflict {
  booking_id: string;
  class_name: string;
  starts_at: string;
  attendee_name: string;
  for_someone_else: boolean;
  /** A lent class (ADR-078): only the academy can cancel it. */
  is_lent?: boolean;
  loses_credit: boolean;
}

export interface SubscriptionFreezePreview {
  days: number;
  days_max: number;
  freezes_remaining: number;
  /** Bogotá days (YYYY-MM-DD): first frozen day, last frozen day, return day. */
  start_date: string;
  last_day: string | null;
  return_date: string | null;
  /** Confirming would schedule it (first day after today) rather than freeze now. */
  scheduled: boolean;
  starts_at: string;
  return_at: string | null;
  estimated_expiration: string | null;
  can_confirm: boolean;
  block: string | null;
  bookings: Array<FreezeBookingConflict>;
}

export interface SubscriptionUnfreezePreview {
  recognized_days: number;
  expiration_date: string;
  freezes_remaining: number;
}

export interface MySubscriptionsResponse {
  subscriptions: Array<ActiveSubscription>;
  summary: SubscriptionSummary;
}

export type SubscriptionRecoveryPlanState = 'active' | 'expired_in_grace' | 'already_reactivated' | 'not_eligible';

export interface SubscriptionRecoveryState {
  plan_state: SubscriptionRecoveryPlanState;
  recoverable_classes: number;
  unused_credits: number;
  grace_deadline: string | null;
}

export interface FreezeHistoryItem {
  at: string;
  /** started · ended · scheduled · rescheduled · schedule_cancelled */
  action: string;
  automatic: boolean;
  actor: string;
  days: number;
  /** First day chosen (scheduled, rescheduled), YYYY-MM-DD. */
  start_date?: string | null;
}

/** A freeze that starts on a later day (Bogotá dates, YYYY-MM-DD). */
export interface ScheduledFreeze {
  start_date: string;
  last_day: string;
  return_date: string;
  days: number;
}

export interface FreezeRequestPayload {
  days: number;
  /** YYYY-MM-DD; omitted or today freezes now, a later day schedules it. */
  start_date?: string;
}

export interface SubscriptionDetail extends ActiveSubscription {
  freeze_events?: Array<FreezeHistoryItem>;
}

export interface ActiveSubscription {
  id: string;
  plan_id: string;
  status: SubscriptionStatus;

  plan_name_snapshot: string;
  class_count_snapshot: number | null;
  price_snapshot: number;
  expiration_policy_snapshot: string;

  benefit_definition_id?: string | null;
  benefit_name_snapshot?: string | null;
  benefit_value_snapshot?: number | null;
  benefit_type_snapshot?: string | null;

  /** @deprecated Prefer benefit_*_snapshot */
  discount_name_snapshot?: string | null;
  discount_value_snapshot?: number | null;
  discount_type_snapshot?: string | null;

  remaining_classes: number | null;
  bonus_classes_remaining?: number;
  bonus_expires_at?: string | null;
  /** Credits recovered by paying (ADR-056). */
  recovered_classes_remaining?: number;
  base_expiration_date?: string | null;
  /** Set when the plan is a "Plan reactivado". */
  reactivated_at?: string | null;
  freeze_enabled_snapshot?: boolean;
  freeze_days_max_snapshot?: number;
  freeze_limit_snapshot?: number;
  freezes_used?: number;
  frozen_started_at?: string | null;
  frozen_until?: string | null;
  scheduled_freeze?: ScheduledFreeze | null;
  can_freeze?: boolean;
  can_unfreeze?: boolean;
  recovery?: SubscriptionRecoveryState | null;
  start_date: string;
  expiration_date: string;
  original_price: number;
  final_price: number;

  // Frontend relations
  plan?: PublicPlan;
}
