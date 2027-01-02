import type { ImageSizes } from '../common/common.models';
import type { GoalPayload, PersonGoal } from '../goals/goals.models';

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  birth_date?: string | null;
  guardian_first_name?: string | null;
  guardian_last_name?: string | null;
  guardian_phone_country_code?: string | null;
  guardian_phone_number?: string | null;
  display_name: string | null;
  phone_country_code?: string | null;
  phone_number?: string | null;
  document_type?: string | null;
  document_value?: string | null;
  city?: string | null;
  address?: string | null;
  photo_url?: string | null;
  photo_sizes?: ImageSizes | null;
  preferred_language?: 'en' | 'es';
  updated_at?: string;
  is_active?: boolean;
  is_email_verified?: boolean;
  requires_onboarding?: boolean;
  onboarding_completed?: boolean;
  onboarding_pending_steps?: Array<string>;
  roles?: Array<string>;
  permissions?: Array<string>;
  has_instructor_profile?: boolean;
  has_password?: boolean;
  has_google?: boolean;
  must_change_password?: boolean;
  cuenta_de_cobro_enabled?: boolean | null;
  is_payee?: boolean;
  profile_completion_percent?: number;
  referral_code?: string | null;
  is_managed?: boolean;
  managed_users_enabled?: boolean;
  instructor_profile?: {
    id: string;
    bio: string | null;
    photo_url: string | null;
    photo_sizes?: ImageSizes | null;
    contact_info: string | null;
    created_at: string;
    updated_at: string;
    completion_percent: number;
  } | null;
  health_profile?: {
    emergency_contact_name?: string | null;
    emergency_contact_relative?: string | null;
    emergency_contact_phone_country_code?: string | null;
    emergency_contact_phone_number?: string | null;
    eps?: string | null;
    existing_medical_conditions?: string | null;
  } | null;
  preferences?: {
    heard_about_us?: string | null;
    current_level?: string | null;
    disciplines?: Array<string>;
    preferred_schedules?: Array<string>;
  } | null;
  /** Null when they have none, or marked several at registration (ADR-093). */
  goal?: PersonGoal | null;
  created_at: string;
}

export interface User {
  id: number | string;
  username: string;
  baseProfileRedirect: string;
  email: string;
  birthDate?: string;
  preferredLanguage?: 'en' | 'es';
  name: string;
  fullName?: string;
  displayName?: string;
  phoneCountryCode?: string;
  phoneNumber?: string;
  documentType?: string;
  documentValue?: string;
  city?: string;
  address?: string;
  avatar?: string;
  avatarSizes?: ImageSizes | null;
  bio?: string;
  isAdmin: boolean;
  isInstructor: boolean;
  isCoach: boolean;
  roles: Array<string>;
  permissions: Array<string>;
  isActive?: boolean;
  isEmailVerified?: boolean;
  requiresOnboarding?: boolean;
  onboardingCompleted?: boolean;
  onboardingPendingSteps?: Array<string>;
  updatedAt?: string;
  hasInstructorProfile?: boolean;
  hasPassword?: boolean;
  hasGoogle?: boolean;
  mustChangePassword?: boolean;
  cuentaDeCobroEnabled?: boolean | null;
  /** Dansship has an expense in their name (ADR-089). */
  isPayee?: boolean;
  profileCompletionPercent?: number;
  referralCode?: string | null;
  isManaged?: boolean;
  managedUsersEnabled?: boolean;
  instructorProfile?: {
    id: string;
    bio?: string | null;
    photoUrl?: string | null;
    photoSizes?: ImageSizes | null;
    contactInfo?: string | null;
    createdAt?: string;
    updatedAt?: string;
    completionPercent?: number;
  } | null;
  joinDate: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  sportBackground?: {
    yearsOfExperience: number;
    trainingFrequency: string;
    preferredStyles: Array<string>;
    hasCompeted: boolean;
  };
  coachingProfile?: {
    yearsTeaching: number;
    certifications: Array<string>;
    specializations: Array<string>;
    teachingLocations: Array<string>;
  };
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface GoogleCredentialPayload {
  credential: string;
}

export interface SetPasswordPayload {
  password: string;
  confirm_password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  confirm_password: string;
  preferred_language?: string;
}

export interface RegisterResponse {
  email: string;
  verification_sent: boolean;
  /** The email was of a light account: nothing was saved and a "create your password" link was sent. */
  claim_link_sent?: boolean;
  message: string;
}

/** Body of the "create your password" link of a light account (ADR-062). */
export interface CreatePasswordPayload {
  token: string;
  password: string;
  confirm_password: string;
}

export interface VerifyEmailPayload {
  token: string;
}

export interface VerifyEmailResponse {
  verified: boolean;
  message: string;
}

export interface ResendVerificationPayload {
  email: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  email: string;
  code: string;
  new_password: string;
}

export interface UpdatePreferredLanguagePayload {
  preferred_language: string;
}

export interface UpdateProfilePayload {
  preferred_language?: string;
  full_name?: string;
  display_name?: string;
  birth_date?: string;
  guardian_first_name?: string;
  guardian_last_name?: string;
  guardian_phone_country_code?: string;
  guardian_phone_number?: string;
  phone_country_code?: string;
  phone_number?: string;
  document_type?: string;
  document_value?: string;
  city?: string;
  address?: string;
  health_profile?: {
    emergency_contact_name?: string | null;
    emergency_contact_relative?: string | null;
    emergency_contact_phone_country_code?: string | null;
    emergency_contact_phone_number?: string | null;
    eps?: string | null;
    existing_medical_conditions?: string | null;
  };
  preferences?: {
    heard_about_us?: string | null;
    current_level?: string | null;
    goal?: GoalPayload;
    disciplines?: Array<string>;
    preferred_schedules?: Array<string>;
  };
}

export interface UserPhotoUploadRequest {
  content_type: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface UserPhotoUploadResponse {
  upload_url: string;
  file_key: string;
}

export interface UserPhotoConfirmRequest {
  file_key: string;
}
