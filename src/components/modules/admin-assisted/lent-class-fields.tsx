import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { PersonPicker } from './person-picker';

import { DansshipAPI, type PersonSearchResult } from '@core/api';
import { usePromise } from '@hooks';

interface LentClassFieldsProps {
  person: PersonSearchResult;
  lender: PersonSearchResult | null;
  scheduledClassId: string;
  onLenderChange: (lender: PersonSearchResult | null) => void;
  /** Whether the chosen lender has a plan that can pay for this class. */
  onReadyChange: (isReady: boolean) => void;
}

/** Whose plan pays for this person's class, with the plan that will be used (ADR-078). */
export function LentClassFields({
  person,
  lender,
  scheduledClassId,
  onLenderChange,
  onReadyChange,
}: LentClassFieldsProps) {
  const { t } = useTranslation('assisted');
  const problem =
    lender?.id === person.id ? 'LENT_CLASS_SAME_PERSON' : lender?.is_managed ? 'LENT_CLASS_MANAGED_ACCOUNT' : null;
  const canPreview = lender !== null && !problem;
  const { response, error, isLoading } = usePromise(
    () =>
      DansshipAPI.assistedAdmin.previewLentClass({
        attendee_user_id: person.id,
        lender_user_id: lender?.id ?? '',
        scheduled_class_id: scheduledClassId,
      }),
    canPreview,
    [person.id, lender?.id, scheduledClassId],
  );
  const preview = canPreview && !isLoading && response?.ok ? response.data : undefined;
  const hasFailed = canPreview && !isLoading && Boolean(error || (response && !response.ok));
  const isReady = preview?.can_lend === true;

  useEffect(() => onReadyChange(isReady), [isReady]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className='grid gap-3 rounded-xl border border-border p-3'>
      <PersonPicker person={lender} onSelect={onLenderChange} label={t('class.lender')} />
      {problem ? <p className='m-0 text-sm text-alert'>{t(`errors.${problem}`)}</p> : null}
      {canPreview && isLoading ? <p className='m-0 text-sm text-muted-foreground'>{t('common.loading')}</p> : null}
      {hasFailed ? <p className='m-0 text-sm text-alert'>{t('errors.generic')}</p> : null}
      {preview && !preview.can_lend ? <p className='m-0 text-sm text-alert'>{t('errors.LENT_CLASS_NO_PLAN')}</p> : null}
      {preview?.can_lend ? (
        <p className='m-0 text-sm'>
          {preview.remaining_classes === null
            ? t('class.lentPlanUnlimited', { plan: preview.plan_name })
            : t('class.lentPlan', {
                plan: preview.plan_name,
                count: preview.remaining_classes,
              })}
        </p>
      ) : null}
      {preview?.can_lend && preview.attendee_has_own_plan ? (
        <p className='m-0 text-sm text-muted-foreground'>{t('class.lentOwnPlan', { person: person.full_name })}</p>
      ) : null}
      {preview?.can_lend && preview.attendee_has_first_free_class ? (
        <p className='m-0 text-sm text-muted-foreground'>
          {t('class.lentFirstFreeClass', { person: person.full_name })}
        </p>
      ) : null}
    </div>
  );
}
