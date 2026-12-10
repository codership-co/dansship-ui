import { useTranslation } from 'react-i18next';

import { ProfileGateNotice } from './profile-gate-notice';

import { useProfileGate } from '@hooks';

/** «Completa tu perfil» while it is pending, in Mis reservas and Mi perfil (ADR-062, addendum 2026-12-09). */
export function ProfileReminder() {
  const { t } = useTranslation();
  const { isProfilePending, ensureProfile } = useProfileGate();

  if (!isProfilePending) {
    return null;
  }

  return (
    <ProfileGateNotice
      reason='reminder'
      actionLabel={t('auth:onboarding.gate.completeNow')}
      onAction={() => ensureProfile({ reason: 'reminder' })}
    />
  );
}
