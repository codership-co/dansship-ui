/**
 * Sending a person with a pending profile to `/auth/onboarding` and back
 * (ADR-062, addendum 2026-12-09). The state travels in the router location.
 */

/** Why the profile is asked: on sign-in, or before an action that needs it. */
export type ProfileGateReason = 'signin' | 'book' | 'plan' | 'action' | 'reminder';

/** What to reopen when the person comes back with the profile completed. */
export type ProfileGateResume = { kind: 'class'; classId: string; week: string } | { kind: 'plan'; planId: string };

export interface ProfileGate {
  reason: ProfileGateReason;
  /** Name of the class or plan the person was about to book or buy. */
  target?: string;
  /** Path to go back to, with its search string. */
  returnTo: string;
  resume?: ProfileGateResume;
}

interface ProfileGateLocationState {
  profileGate?: ProfileGate;
}

interface ProfileResumeLocationState {
  profileResume?: ProfileGateResume;
}

export const buildProfileGateState = (gate: ProfileGate): ProfileGateLocationState => ({ profileGate: gate });

export const readProfileGate = (state: unknown): ProfileGate | null => {
  const gate = (state as ProfileGateLocationState | null)?.profileGate;

  if (!gate || typeof gate.returnTo !== 'string' || !gate.returnTo.startsWith('/')) {
    return null;
  }

  return gate;
};

/** Location state that reopens the class or plan after the profile is completed. */
export const buildProfileResumeState = (resume: ProfileGateResume | undefined): ProfileResumeLocationState =>
  resume ? { profileResume: resume } : {};

export const readProfileResume = <K extends ProfileGateResume['kind']>(
  state: unknown,
  kind: K,
): Extract<ProfileGateResume, { kind: K }> | null => {
  const resume = (state as ProfileResumeLocationState | null)?.profileResume;

  return resume?.kind === kind ? (resume as Extract<ProfileGateResume, { kind: K }>) : null;
};

export const currentPath = (location: { pathname: string; search?: string }) =>
  `${location.pathname}${location.search ?? ''}`;

interface OnboardingFlags {
  requiresOnboarding?: boolean;
  onboardingCompleted?: boolean;
  onboardingPendingSteps?: Array<string>;
  isInstructor?: boolean;
}

/** The person still has profile steps to complete. */
export const isProfilePending = (user: OnboardingFlags) =>
  Boolean(user.requiresOnboarding && !user.onboardingCompleted);

/**
 * Onboarding that cannot be postponed: an instructor (or an instructor's track, which
 * activates their access) keeps it taking over every page as before.
 * Steps come as `<track>:<step>`.
 */
export const mustCompleteOnboarding = (user: OnboardingFlags) =>
  Boolean(user.isInstructor) || (user.onboardingPendingSteps ?? []).some(step => step.startsWith('instructor:'));
