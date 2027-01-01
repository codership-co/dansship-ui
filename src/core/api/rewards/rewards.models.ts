import type { ImageSizes } from '../common/common.models';

/** Points and medals (ADR-086). Every number comes from the API; the screens only show them. */

export type RewardProfile = 'student' | 'instructor' | 'substitute';

export interface RewardPerson {
  user_id: string;
  name: string;
  is_self: boolean;
}

/** Points of last year that can still be redeemed. */
export interface ExpiringPoints {
  season_year: number;
  points: number;
  expires_on: string;
}

export interface RewardStreak {
  current_weeks: number;
  best_weeks: number;
  /** Best streak of last year; null when there was none. */
  previous_year_best_weeks: number | null;
  protection_weeks_left: number;
  attended_this_week: boolean;
}

export interface RewardStudentStats {
  streak: RewardStreak;
  classes_this_year: number;
  classes_total: number;
}

export interface RewardTeamStats {
  classes_taught_this_year: number;
  same_day_attendance_this_year: number;
  team_since: string | null;
  months_in_team: number;
}

export type RewardMedalMetric =
  | 'founder_year'
  | 'classes_attended'
  | 'months_in_dansship'
  | 'weeks_with_class_in_year'
  | 'team_founder_year'
  | 'classes_taught'
  | 'months_in_team'
  | 'people_referred';

export interface RewardMedal {
  code: string;
  name: string;
  metric: RewardMedalMetric;
  /** Year of a yearly medal. */
  edition: number | null;
  current: number;
  target: number;
  is_awarded: boolean;
  awarded_on: string | null;
}

export type RewardEarnReason =
  | 'class_attended'
  | 'class_rated'
  | 'streak'
  | 'early_renewal'
  | 'late_cancel'
  | 'class_taught'
  | 'same_day_attendance';

export interface RewardRate {
  reason: RewardEarnReason;
  points: number;
  /** Weeks of a streak block, or minutes of notice. */
  count: number | null;
}

export interface RewardRateGroup {
  audience: 'student' | 'instructor';
  rates: Array<RewardRate>;
}

export type ChallengeGoalType = 'classes' | 'distinct_classes' | 'selected_classes' | 'consecutive_weeks';

/** A challenge as the person sees it. */
export interface RewardChallengeProgress {
  id: string;
  name: string;
  description: string | null;
  goal_type: ChallengeGoalType;
  points: number;
  starts_on: string;
  ends_on: string;
  /** Only for `selected_classes`. */
  class_names: Array<string>;
  current: number;
  target: number;
  is_completed: boolean;
  /** The goal is reached, but the points still need a class of a paid plan. */
  needs_paid_class: boolean;
}

export type RewardFirstStepCode = 'first_class' | 'rate_class' | 'another_class' | 'first_plan';

export interface RewardFirstSteps {
  points: number;
  is_completed: boolean;
  steps: Array<{ code: RewardFirstStepCode; is_done: boolean }>;
}

export interface RewardSummary {
  profile: RewardProfile;
  year: number;
  counting_starts_on: string;
  people: Array<RewardPerson>;
  person_user_id: string;
  /** Null when looking at a minor: their points are in the guardian's account. */
  balance: number | null;
  expiring: ExpiringPoints | null;
  year_points_expire_on: string;
  /** Null when the person cannot redeem a class. */
  class_points_cost: number | null;
  /** 0 when the balance is enough. */
  class_missing_points: number | null;
  can_redeem_merch: boolean;
  student: RewardStudentStats | null;
  team: RewardTeamStats | null;
  challenges: Array<RewardChallengeProgress>;
  first_steps: RewardFirstSteps | null;
  /** False for anyone under 18. */
  can_share: boolean;
  referral_code: string | null;
  medals: Array<RewardMedal>;
  rate_groups: Array<RewardRateGroup>;
}

export interface RedeemableClass {
  id: string;
  name: string;
  class_group_name: string;
}

interface RedeemableCost {
  points_cost: number;
  /** 0 when the balance is enough. */
  missing_points: number;
  /** Null when the balance is not enough. */
  balance_after: number | null;
}

export interface RewardClassOffer extends RedeemableCost {
  validity_days: number;
  limited_by_plan: boolean;
  class_group_names: Array<string>;
  classes: Array<RedeemableClass>;
}

export interface RedeemableProduct extends RedeemableCost {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  image_sizes?: ImageSizes | null;
  is_available: boolean;
}

export interface RewardCatalog {
  balance: number;
  class_offer: RewardClassOffer | null;
  products: Array<RedeemableProduct>;
}

export type RedemptionKind = 'class' | 'merch';

export type RedemptionStatus =
  'available' | 'booked' | 'used' | 'expired' | 'pending_pickup' | 'delivered' | 'cancelled';

export interface RewardRedemption {
  id: string;
  kind: RedemptionKind;
  item_name: string;
  points_cost: number;
  status: RedemptionStatus;
  status_at: string | null;
  created_at: string;
}

export interface CreateRedemptionPayload {
  kind: RedemptionKind;
  product_id?: string;
  /** Cost shown on the screen; the API rejects it when it changed. */
  expected_points: number;
  /** One per confirmation: the API never redeems the same one twice. */
  request_id: string;
}

export interface RewardMovement {
  id: string;
  entry_type: 'earn' | 'reversal' | 'redeem' | 'refund' | 'expire';
  reason: RewardEarnReason | 'challenge' | 'first_steps' | 'adjustment' | 'redemption' | 'expiry';
  points: number;
  detail: string | null;
  redemption_kind: RedemptionKind | null;
  season_year: number;
  person_name: string | null;
  occurred_at: string;
}

export interface AdminRewardRedemption extends RewardRedemption {
  user_id: string;
  user_name: string;
}

export interface AdminRedemptionsParams {
  search?: string;
  show: 'pending_pickup' | 'all';
  limit: number;
  offset: number;
}

export interface LostRhythmPerson {
  user_id: string;
  name: string;
  /** The contact is then the guardian. */
  is_minor: boolean;
  last_class_on: string;
  streak_weeks: number;
  remaining_classes: number | null;
  is_unlimited: boolean;
  plan_expires_on: string;
  contact_name: string;
  phone_country_code: string | null;
  phone_number: string | null;
}

export interface RewardSettingsValues {
  points_class_attended: number;
  points_class_rated: number;
  points_first_steps: number;
  points_streak: number;
  points_early_renewal: number;
  points_late_cancel: number;
  late_cancel_min_notice_minutes: number;
  points_class_taught: number;
  points_same_day_attendance: number;
  class_points_cost: number;
  class_validity_days: number;
  streak_protection_weeks: number;
}

export interface RewardSettings extends RewardSettingsValues {
  streak_block_weeks: number;
  lost_rhythm_min_streak_weeks: number;
  lost_rhythm_days: number;
  classes: Array<RedeemableClass & { is_redeemable: boolean }>;
}

export interface UpdateRewardSettingsPayload extends RewardSettingsValues {
  redeemable_class_ids: Array<string>;
}

export interface AdminUserRewards {
  profile: RewardProfile;
  year: number;
  /** Null for a minor: the guardian keeps the points. */
  balance: number | null;
  streak_weeks: number;
  classes_this_year: number;
  classes_taught_this_year: number | null;
  medals: Array<RewardMedal>;
}

export interface RewardChallengePayload {
  name: string;
  description: string | null;
  goal_type: ChallengeGoalType;
  goal: number;
  starts_on: string;
  ends_on: string;
  points: number;
  class_ids: Array<string>;
}

export interface AdminRewardChallenge extends RewardChallengePayload {
  id: string;
  class_names: Array<string>;
  is_active: boolean;
  /** Turned on once: only the name and description can change. */
  is_locked: boolean;
  status: 'inactive' | 'scheduled' | 'running' | 'finished';
  /** Null when it was never turned on. */
  participants: number | null;
  completed: number | null;
}

export interface PointsAdjustmentPayload {
  /** Negative takes points away. */
  points: number;
  reason: string;
  /** One per confirmation: the API never applies the same one twice. */
  request_id: string;
}
