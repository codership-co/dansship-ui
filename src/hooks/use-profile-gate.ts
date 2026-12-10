import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { useAuth } from '@contexts';
import { PageURLS } from '@core/constants';
import { buildProfileGateState, currentPath, type ProfileGateReason, type ProfileGateResume } from '@helpers';

interface EnsureProfileOptions {
  reason: ProfileGateReason;
  target?: string;
  resume?: ProfileGateResume;
}

/**
 * Before an action outside events, sends a person with a pending profile to
 * complete it and back to the action (ADR-062, addendum 2026-12-09).
 *
 * `ensureProfile` returns `true` when the action may go on now.
 */
export function useProfileGate() {
  const { requireOnboarding } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const ensureProfile = useCallback(
    ({ reason, target, resume }: EnsureProfileOptions) => {
      if (!requireOnboarding) {
        return true;
      }

      navigate(PageURLS.auth.onboarding, {
        state: buildProfileGateState({ reason, target, resume, returnTo: currentPath(location) }),
        viewTransition: true,
      });

      return false;
    },
    [location, navigate, requireOnboarding],
  );

  return { isProfilePending: requireOnboarding, ensureProfile };
}
