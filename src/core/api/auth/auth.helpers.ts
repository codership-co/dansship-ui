import { PageURLS } from '@core/constants';
import { ROLE } from '@core/permissions';

import type { AuthUser, User } from './auth.models';

const extractUsername = (email?: string): string => email?.split('@')[0] || 'user';

const getUserRoles = (authUser: AuthUser) => {
  const userRoles = authUser.roles ?? [ROLE.USER];

  return userRoles.map((r: string) => r.toLowerCase() as ROLE);
};

export const mapAuthUserToUser = (authUser: AuthUser): User => {
  const username = extractUsername(authUser.email);
  const roles = getUserRoles(authUser);
  const permissions = authUser.permissions || [];
  const fullName = authUser.full_name || username;
  const displayName = authUser.display_name || fullName;
  let baseProfileRedirect: string = PageURLS.classes;

  if (roles.includes(ROLE.ADMIN)) {
    baseProfileRedirect = PageURLS.admin.reports;
  } else if (roles.includes(ROLE.AREA_LEADER)) {
    baseProfileRedirect = PageURLS.admin.scheduleBuilder;
  } else if (roles.includes(ROLE.INSTRUCTOR)) {
    baseProfileRedirect = PageURLS.instructor.root;
  }

  return {
    id: authUser.id,
    username,
    baseProfileRedirect,
    email: authUser.email || '',
    birthDate: authUser.birth_date ?? undefined,
    preferredLanguage: authUser.preferred_language,
    name: displayName,
    fullName,
    displayName,
    phoneCountryCode: authUser.phone_country_code ?? undefined,
    phoneNumber: authUser.phone_number ?? undefined,
    documentType: authUser.document_type ?? undefined,
    documentValue: authUser.document_value ?? undefined,
    city: authUser.city ?? undefined,
    address: authUser.address ?? undefined,
    avatar: authUser.photo_url ?? undefined,
    avatarSizes: authUser.photo_sizes,
    isAdmin: roles.includes(ROLE.ADMIN),
    isInstructor: roles.includes(ROLE.INSTRUCTOR),
    isCoach: roles.includes(ROLE.COACH),
    roles: roles,
    permissions: permissions,
    isActive: authUser.is_active,
    isEmailVerified: authUser.is_email_verified,
    requiresOnboarding: authUser.requires_onboarding,
    onboardingCompleted: authUser.onboarding_completed,
    onboardingPendingSteps: authUser.onboarding_pending_steps || [],
    updatedAt: authUser.updated_at,
    hasInstructorProfile: authUser.has_instructor_profile,
    hasPassword: authUser.has_password ?? false,
    hasGoogle: authUser.has_google ?? false,
    mustChangePassword: authUser.must_change_password ?? false,
    cuentaDeCobroEnabled: authUser.cuenta_de_cobro_enabled,
    isPayee: authUser.is_payee ?? false,
    profileCompletionPercent: authUser.profile_completion_percent,
    referralCode: authUser.referral_code ?? null,
    isManaged: authUser.is_managed ?? false,
    managedUsersEnabled: authUser.managed_users_enabled ?? false,
    instructorProfile: authUser.instructor_profile
      ? {
          id: authUser.instructor_profile.id,
          bio: authUser.instructor_profile.bio,
          photoUrl: authUser.instructor_profile.photo_url,
          photoSizes: authUser.instructor_profile.photo_sizes,
          contactInfo: authUser.instructor_profile.contact_info,
          createdAt: authUser.instructor_profile.created_at,
          updatedAt: authUser.instructor_profile.updated_at,
          completionPercent: authUser.instructor_profile.completion_percent,
        }
      : null,
    joinDate: authUser.created_at || new Date().toISOString(),
    level: 'Beginner',
  };
};
