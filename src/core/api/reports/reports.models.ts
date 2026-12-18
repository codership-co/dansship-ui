export interface ClassOccupancyItem {
  scheduled_class_id: string;
  class_name: string;
  instructor: string;
  instructor_name?: string | null;
  room: string;
  class_date: string;
  start_time?: string;
  capacity: number;
  enrolled: number;
  fill_rate: number;
}

export interface GroupedOccupancyItem {
  class_name: string;
  total_capacity: number;
  total_enrolled: number;
  sessions: number;
  average_fill_rate: number;
}

export type OccupancyDetailSort = 'date_desc' | 'fill_rate_desc' | 'fill_rate_asc' | 'class_name_asc';

export interface OccupancyFilters {
  classType?: string;
  roomId?: string;
  instructorId?: string;
}

export interface ClassOccupancyReport {
  items: Array<ClassOccupancyItem>;
  average_fill_rate: number;
}

export interface AttendanceTrendPoint {
  week: string;
  attended: number;
  no_show: number;
  attendance_rate: number;
  no_show_rate: number;
}

export interface AttendanceReport {
  trend: Array<AttendanceTrendPoint>;
}

export interface RevenueByPlanItem {
  plan_name: string;
  subscription_count: number;
  gross_revenue: string;
  net_revenue: string;
  discount_impact: string;
}

export interface RevenueTrendPoint {
  week: string;
  subscription_count: number;
  gross_revenue: string;
  net_revenue: string;
}

export interface RevenueIndicatorsReport {
  by_plan: Array<RevenueByPlanItem>;
  trend: Array<RevenueTrendPoint>;
}

export interface MoneyTotals {
  intent_count: number;
  cash_collected: string;
  wallet_applied: string;
  recognized_total: string;
  tax_collected: string;
}

export interface CashRevenueByTypeItem extends MoneyTotals {
  purchase_type: string;
}

export interface CashRevenueTrendPoint extends MoneyTotals {
  week: string;
  purchase_type: string;
}

export interface CashRevenueReport {
  totals: MoneyTotals;
  by_purchase_type: Array<CashRevenueByTypeItem>;
  trend: Array<CashRevenueTrendPoint>;
}

export interface TaxCollectedByTypeItem {
  tax_type_name: string | null;
  tax_collected: string;
  intent_count: number;
}

export interface TaxCollectedTrendPoint {
  week: string;
  tax_collected: string;
  intent_count: number;
}

export interface TaxCollectedReport {
  total_tax_collected: string;
  by_tax_type: Array<TaxCollectedByTypeItem>;
  trend: Array<TaxCollectedTrendPoint>;
}

export interface WalletLiabilityReport {
  outstanding_liability: string;
  positive_balance_users: number;
}

export interface GiftValueByStatusItem {
  status: string;
  gift_count: number;
  value: string;
}

export interface GiftValueReport {
  pending_claim: GiftValueByStatusItem;
  claimed: GiftValueByStatusItem;
  expired: GiftValueByStatusItem;
}

export interface BenefitCostCounts {
  trial_classes_granted: number;
  bonus_allowances_granted: number;
  bonus_classes_granted: number;
  monetary_benefits_applied: number;
  monetary_discount_total: string;
}

export interface BenefitCostReport {
  counts: BenefitCostCounts;
}

export interface PromotionCostRow {
  promotion_code: string;
  plan_id: string;
  plan_name: string;
  purchases: number;
  unit_normal_price: string;
  normal_price_total: string;
  collected: string;
  cash_collected: string;
  wallet_applied: string;
  given_up: string;
}

export interface PromotionCostTotals {
  purchases: number;
  normal_price_total: string;
  collected: string;
  cash_collected: string;
  wallet_applied: string;
  given_up: string;
}

export interface PromotionCostReport {
  totals: PromotionCostTotals;
  rows: Array<PromotionCostRow>;
  refunded_gifts: { gift_count: number; amount: string };
  without_discount: { purchase_count: number; collected: string };
}

export interface ActiveStudentsTrendPoint {
  week: string;
  unique_students: number;
}

export interface ActiveStudentsReport {
  trend: Array<ActiveStudentsTrendPoint>;
}

export interface AcquisitionTrendPoint {
  week: string;
  trial_students: number;
  paying_students: number;
}

export interface AcquisitionReport {
  trend: Array<AcquisitionTrendPoint>;
}

export interface RenewalChurnTrendPoint {
  week: string;
  renewals: number;
  churned: number;
}

export interface RenewalChurnReport {
  trend: Array<RenewalChurnTrendPoint>;
}

export interface TrialConversionReport {
  trial_students: number;
  converted_students: number;
  conversion_rate: number;
}

export interface TrialStudentWithoutPlanItem {
  user_id: string;
  student_name: string;
  /** Null for managed (minor) accounts: contact the guardian instead. */
  email: string | null;
  is_managed: boolean;
  guardian_name: string | null;
  guardian_email: string | null;
  trial_granted_at: string;
}

export interface TrialStudentsWithoutPlanReport {
  items: Array<TrialStudentWithoutPlanItem>;
}

export interface PendingDuoAssignmentItem {
  assignment_id: string;
  buyer_user_id: string;
  buyer_name: string;
  buyer_email: string | null;
  partner_email: string;
  plan_name?: string | null;
  purchased_at: string;
  days_pending: number;
}

export interface PendingDuoAssignmentsReport {
  items: Array<PendingDuoAssignmentItem>;
}

export interface ActiveStudentListItem {
  user_id: string;
  full_name: string;
  email: string;
  phone: string;
  plan: string;
}

export interface ActiveStudentsListReport {
  items: Array<ActiveStudentListItem>;
}

export interface NetRevenueByClassTypeItem {
  class_definition_id: string;
  class_type_name: string;
  booking_count: number;
  net_revenue: string;
}

export interface NetRevenueByClassTypeReport {
  items: Array<NetRevenueByClassTypeItem>;
}

export interface SubscriptionUsageReport {
  active_subscriptions: number;
  total_remaining_classes: number;
  average_remaining_classes: number;
  expiration_rate: number;
  renewal_rate: number;
  frozen_subscriptions?: number;
  frozen_remaining_classes?: number;
}

export interface UnderutilizedScheduleItem {
  scheduled_class_id: string;
  class_name: string;
  instructor_name: string | null;
  room: string;
  start_time: string;
  capacity: number;
  enrolled: number;
  fill_rate: number;
}

export interface UnderutilizedScheduleReport {
  items: Array<UnderutilizedScheduleItem>;
}

export interface StudioRentalUtilizationRow {
  room_id: string;
  room_name: string;
  available_hours: number;
  booked_hours: number;
  utilization_rate: number;
}

export interface StudioRentalUtilizationReport {
  items: Array<StudioRentalUtilizationRow>;
  totals: StudioRentalUtilizationRow;
}

export interface StudioRentalFunnelCounts {
  pending_payment: number;
  on_hold?: number;
  confirmed: number;
  cancelled: number;
}

export interface StudioRentalFunnelReport {
  requests: StudioRentalFunnelCounts;
  series: StudioRentalFunnelCounts;
  request_confirmation_rate: number;
  series_confirmation_rate: number;
}

export interface StudioRentalMixItem {
  kind: string;
  count: number;
  total_price: string;
}

export interface StudioRentalMixReport {
  items: Array<StudioRentalMixItem>;
}

export interface EventRevenueByOfferingItem extends MoneyTotals {
  offering_type: 'event' | 'combo' | string;
  offering_id: string;
  offering_name: string;
  type?: string | null;
}

export interface EventRevenueReport {
  totals: MoneyTotals;
  by_offering: Array<EventRevenueByOfferingItem>;
}

export interface EventFillItem {
  event_id: string;
  event_name: string;
  type: string;
  starts_at: string;
  capacity: number;
  holding_registrations: number;
  is_collaboration?: boolean;
  fill_rate: number;
}

export interface EventFillReport {
  items: Array<EventFillItem>;
}

export interface InstructorPerformanceRow {
  instructor_id: string;
  instructor_name: string;
  classes_taught: number;
  hours_taught: number;
  occupancy_rate: number;
  attendance_reliability: number;
  cancellation_rate: number;
  student_retention: number;
  average_instructor_rating?: number | null;
  instructor_rating_count?: number;
}

export interface InstructorPerformanceReport {
  items: Array<InstructorPerformanceRow>;
}

export interface InstructorCancellationReasonItem {
  reason: string;
  count: number;
}

export interface InstructorCancellationTrendPoint {
  week: string;
  cancellation_count: number;
}

export interface InstructorCancellationReport {
  total_cancellations: number;
  per_instructor: Record<string, number>;
  reason_breakdown: Array<InstructorCancellationReasonItem>;
  trend: Array<InstructorCancellationTrendPoint>;
}

export interface ClassCancellationItem {
  scheduled_class_id: string;
  class_name: string;
  instructor_id: string | null;
  room: string;
  start_time: string;
  cancelled_at: string;
  cancelled_by_user_id: string | null;
  cancellation_note: string | null;
}

export interface ClassCancellationTrendPoint {
  week: string;
  cancellation_count: number;
}

export interface ClassCancellationReport {
  total_cancellations: number;
  items: Array<ClassCancellationItem>;
  trend: Array<ClassCancellationTrendPoint>;
}

export interface ClassRecoveryReportBucket {
  classes: number;
  revenue: number | string;
}

export interface ClassRecoveryReportPlanRow {
  plan_name: string;
  lost_classes: number;
  recovered_paid: number;
  courtesy: number;
  revenue: number | string;
}

/** Finance block "Recuperación de clases" (ADR-056). */
export interface ClassRecoveryReport {
  payments_count: number;
  revenue: number | string;
  cash_collected: number | string;
  wallet_applied: number | string;
  classes_recovered: number;
  lost_classes: number;
  courtesy_returns: number;
  active_plan: ClassRecoveryReportBucket;
  reactivated_plan: ClassRecoveryReportBucket;
  plan_extensions: number;
  returned_to_wallet_count: number;
  returned_to_wallet_amount: number | string;
  by_plan: Array<ClassRecoveryReportPlanRow>;
}

/** Birthdays report (ADR-075). Only day and month: never the year or the age. */
export type BirthdayPeriod = 'week' | 'next_week' | 'month';
export type BirthdayGroup = 'community' | 'instructors' | 'all';
export type BirthdayTag = 'instructor' | 'area_leader' | 'substitute' | 'community' | 'minor';

export interface BirthdayFilters {
  period: BirthdayPeriod;
  group: BirthdayGroup;
  /** 1–12, only for `period: 'month'`. */
  month?: number;
}

export interface BirthdayReportItem {
  user_id: string;
  full_name: string;
  birth_day: number;
  birth_month: number;
  /** Day inside the period (`yyyy-MM-dd`), for the weekday label. */
  celebration_date: string;
  is_today: boolean;
  tags: Array<BirthdayTag>;
  /** For a minor: the guardian's contact. */
  email: string | null;
  phone: string | null;
  guardian_name: string | null;
}

export interface BirthdayReport {
  period_start: string;
  period_end: string;
  items: Array<BirthdayReportItem>;
}
