import { describe, expect, it } from 'vitest';

import {
  buildProfileGateState,
  buildProfileResumeState,
  isProfilePending,
  mustCompleteOnboarding,
  readProfileGate,
  readProfileResume,
} from './profile-gate';

describe('profile gate state', () => {
  it('reads back the gate it built', () => {
    const gate = { reason: 'book' as const, target: 'Pole 1', returnTo: '/classes?for=1' };

    expect(readProfileGate(buildProfileGateState(gate))).toEqual(gate);
  });

  it('ignores a missing gate or a return path outside the app', () => {
    expect(readProfileGate(null)).toBeNull();
    expect(readProfileGate({ profileGate: { reason: 'book', returnTo: 'https://example.com' } })).toBeNull();
  });

  it('reads a resume only for the kind asked', () => {
    const state = buildProfileResumeState({ kind: 'plan', planId: 'p1' });

    expect(readProfileResume(state, 'plan')).toEqual({ kind: 'plan', planId: 'p1' });
    expect(readProfileResume(state, 'class')).toBeNull();
    expect(buildProfileResumeState(undefined)).toEqual({});
  });
});

describe('pending profile', () => {
  it('is pending while onboarding is required and not completed', () => {
    expect(isProfilePending({ requiresOnboarding: true, onboardingCompleted: false })).toBe(true);
    expect(isProfilePending({ requiresOnboarding: true, onboardingCompleted: true })).toBe(false);
    expect(isProfilePending({ requiresOnboarding: false })).toBe(false);
  });

  it('cannot be postponed only while an instructor step is pending', () => {
    expect(mustCompleteOnboarding({ onboardingPendingSteps: ['student:profile'] })).toBe(false);
    expect(mustCompleteOnboarding({ onboardingPendingSteps: ['instructor:certifications'] })).toBe(true);
    expect(mustCompleteOnboarding({})).toBe(false);
    expect(mustCompleteOnboarding({ isInstructor: true, onboardingPendingSteps: ['student:profile'] })).toBe(true);
  });
});
