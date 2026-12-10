import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';

import { type ProfileGateReason } from '@helpers';

interface ProfileGateNoticeProps {
  reason: ProfileGateReason;
  /** Class or plan the person was about to book or buy. */
  target?: string;
  actionLabel: string;
  onAction: () => void;
}

/**
 * Says why the profile is asked and offers the way out: «Completar después» on the
 * onboarding page, «Completar perfil» in the reminders (ADR-062, addendum 2026-12-09).
 */
export function ProfileGateNotice({ reason, target, actionLabel, onAction }: ProfileGateNoticeProps) {
  const { t } = useTranslation();
  const key = reason === 'action' || ((reason === 'book' || reason === 'plan') && !target) ? 'action' : reason;

  return (
    <div
      role='note'
      className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-tertiary-200 bg-tertiary-50 px-4 py-3'
    >
      <p className='m-0 text-sm'>
        <b className='block text-tertiary-800'>{t(`auth:onboarding.gate.${key}Title`, { target })}</b>
        <span>{t(`auth:onboarding.gate.${key}Text`)}</span>
      </p>
      <Button variant='text' color='primary' size='small' onClick={onAction}>
        {actionLabel}
      </Button>
    </div>
  );
}
