import type { ImageSizes } from '../common/common.models';
import type { GoalHistoryItem, PersonGoal } from '../goals/goals.models';
import type { OutrankedCode, PromotionPreview } from '../payments/payments.models';

export interface UsersSearchParams {
  search?: string;
  is_instructor?: boolean;
  /** Only light accounts (no password yet; ADR-062). */
  is_light_account?: boolean;
  limit?: number;
  offset?: number;
}

export interface UserListPage {
  items: Array<UserResponse>;
  total: number;
  limit: number;
  offset: number;
}

export interface AdminEmailLookupResponse {
  status: 'available' | 'placeholder' | 'registered';
  user_id: string | null;
  full_name: string | null;
  phone_country_code: string | null;
  phone_number: string | null;
}

export interface AdminRegisterUserPayload {
  email: string;
  email_confirmation: string;
  terms_accepted: true;
  profile: Record<string, unknown>;
  health: Record<string, unknown>;
  preferences: Record<string, unknown>;
}

export interface AdminRegisterUserResponse {
  user_id: string;
  temporary_password: string;
  temporary_password_expires_at: string;
  is_email_verified: boolean;
  completed_placeholder: boolean;
}

export interface AdminUpdateOnboardingPayload {
  profile: Record<string, unknown>;
  health: Record<string, unknown>;
  preferences: Record<string, unknown>;
}

export interface InPersonPlanPreview {
  is_valid: boolean;
  original_price: string | number;
  final_price: string | number;
  discount_amount: string | number;
  amount_to_charge: string | number;
  wallet_amount_applied: string | number;
  tax_type_name: string;
  tax_rate_percentage: string | number;
  tax_amount: string | number;
  base_amount: string | number;
  rejection_reason: string | null;
  promotion?: PromotionPreview | null;
  outranked_codes?: Array<OutrankedCode>;
}

export interface InPersonPlanPurchasePayload {
  plan_id: string;
  payment_method_type: 'transfer';
  discount_code?: string | null;
  referral_code?: string | null;
  is_quarterly?: boolean;
  idempotency_key?: string;
  /** The admin marks that the customer accepted the promotion terms in person. */
  promotion_terms_accepted?: boolean;
  promotion_terms_version_id?: string;
}

export interface InPersonPlanPurchaseResponse {
  id: string;
  status: string;
  amount: string | number;
  user_id: string;
  subscription_id: string | null;
  proof_url: string | null;
}

export interface TemporaryPasswordResponse {
  user_id: string;
  temporary_password: string;
  temporary_password_expires_at: string;
}

export interface UserDeactivateResponse {
  deactivated: boolean;
}

export interface UserReactivateResponse {
  reactivated: boolean;
}

export interface UserResponse {
  id: string;
  full_name: string;
  onboarding_completed?: boolean;
  /** Created by a simple registration and not claimed yet (ADR-062). */
  is_light_account?: boolean;
  /** Dansship has an expense in their name (ADR-089). */
  is_payee?: boolean;
  has_instructor_profile?: boolean;
  email: string;
  created_at?: string;
  roles?: Array<string>;
  permissions?: Array<string>;
}

export interface AdminUserHealthProfile {
  emergency_contact_name: string | null;
  emergency_contact_relative: string | null;
  emergency_contact_phone_country_code: string | null;
  emergency_contact_phone_number: string | null;
  eps: string | null;
  existing_medical_conditions: string | null;
}

export interface AdminUserPreferences {
  heard_about_us: string | null;
  disciplines: Array<string>;
  current_level: string | null;
  preferred_schedules: Array<string>;
}

export interface AdminInstructorAvailability {
  day_of_week: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
  start_time: string;
  end_time: string;
}

export interface AdminInstructorDiscipline {
  discipline_name: string;
  years_experience: number;
}

export interface AdminInstructorCertification {
  id: string;
  instructor_profile_id: string;
  title: string;
  issuer: string;
  file_key: string;
  issue_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminUserInstructorProfile {
  id: string;
  bio: string | null;
  photo_url: string | null;
  photo_sizes?: ImageSizes | null;
  contact_info: string | null;
  business_status: string | null;
  is_substitute?: boolean;
  created_at: string;
  updated_at: string;
  completion_percent?: number;
  instagram?: string | null;
  availability?: Array<AdminInstructorAvailability>;
  disciplines?: Array<AdminInstructorDiscipline>;
  certifications?: Array<AdminInstructorCertification>;
}

export type AppNotificationPermission = 'not_determined' | 'denied' | 'authorized' | 'provisional';

/** A phone where the person uses the mobile app (ADR-094). */
export interface AppDevice {
  platform: 'ios' | 'android';
  model: string;
  os_version: string;
  app_version: string;
  notification_permission: AppNotificationPermission;
  first_seen_at: string;
  last_seen_at: string;
}

export interface AppUsage {
  /** Opened it signed in within the last `active_window_days`. */
  uses_app: boolean;
  active_window_days: number;
  /** Last used first. */
  devices: Array<AppDevice>;
}

export interface AdminUserDetailsResponse {
  /** Null for a minor in someone's care: the guardian is who signs in. */
  app_usage: AppUsage | null;
  goal: PersonGoal | null;
  /** Newest first, the current one included (ADR-093). */
  goal_history: Array<GoalHistoryItem>;
  id: string;
  email: string;
  full_name: string;
  photo_url: string | null;
  photo_sizes?: ImageSizes | null;
  birth_date: string | null;
  guardian_first_name: string | null;
  guardian_last_name: string | null;
  guardian_phone_country_code: string | null;
  guardian_phone_number: string | null;
  display_name: string | null;
  phone_country_code: string | null;
  phone_number: string | null;
  document_type: string | null;
  document_value: string | null;
  city: string | null;
  address: string | null;
  preferred_language: 'en' | 'es';
  created_at: string;
  updated_at: string;
  is_active: boolean;
  is_email_verified: boolean;
  must_change_password?: boolean;
  requires_onboarding: boolean;
  onboarding_completed: boolean;
  onboarding_pending_steps: Array<string>;
  roles: Array<string>;
  permissions: Array<string>;
  has_instructor_profile: boolean;
  instructor_onboarding_completed?: boolean;
  instructor_business_status?: string | null;
  health_profile: AdminUserHealthProfile | null;
  preferences: AdminUserPreferences | null;
  instructor_profile: AdminUserInstructorProfile | null;
}
