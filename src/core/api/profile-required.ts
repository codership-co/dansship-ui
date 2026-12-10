import { DANSSHIP_ERROR_CODE, DansshipAPIError } from './dansship.error';

type ProfileRequiredListener = () => void;

const listeners = new Set<ProfileRequiredListener>();

/**
 * Subscribes to API answers that an action needs the completed profile
 * (`ONBOARDING_REQUIRED`, ADR-062 addendum 2026-12-09). Returns the unsubscribe.
 */
export function onProfileRequired(listener: ProfileRequiredListener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/** Tells the listeners when an API error says the profile must be completed first. */
export function notifyIfProfileRequired(error: unknown): void {
  if (!(error instanceof DansshipAPIError) || error.body?.error_code !== DANSSHIP_ERROR_CODE.ONBOARDING_REQUIRED) {
    return;
  }

  listeners.forEach(listener => listener());
}
