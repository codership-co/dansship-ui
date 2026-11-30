import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuClock } from 'react-icons/lu';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { ConfirmationRuleDialog } from './confirmation-rule-dialog';

import { ConfirmDialog } from '@components/modals';
import { Badge } from '@components/ui';
import { useOrPermissions } from '@contexts';
import {
  applyConfirmationDraft,
  CONFIRMATION_WEEKDAY_KEYS,
  type ConfirmationRuleDraft,
  confirmationRuleKey,
  DansshipAPI,
  draftFromConfirmationRule,
  EMPTY_CONFIRMATION_DRAFT,
  expandConfirmationDraft,
  formatConfirmationClock,
  formatConfirmationLead,
  type InstructorConfirmationRule,
  type InstructorConfirmationRuleInput,
  type InstructorConfirmationRules,
  instructorConfirmationErrorCode,
  instructorConfirmationErrorKey,
  removeConfirmationRule,
} from '@core/api';
import { PageURLS } from '@core/constants';
import { AdminPermissions } from '@core/permissions';
import { useCallablePromise, useInstructorConfirmationRules, useInstructorConfirmationSettings } from '@hooks';

interface InstructorConfirmationCardProps {
  instructorProfileId: string;
  instructorName: string;
}

/** «Aviso diario por WhatsApp» block of the Vista 360 (ADR-048 addendum 2026-11-26). */
export function InstructorConfirmationCard({ instructorProfileId, instructorName }: InstructorConfirmationCardProps) {
  const { t } = useTranslation();
  const canSeeGeneral = useOrPermissions(AdminPermissions.instructorConfirmationSettings);
  const { data, error, isLoading, reload } = useInstructorConfirmationRules(instructorProfileId);
  /*
   * The PUT answers with the saved set: show it at once, so a quick second save
   * never builds on the set from before the first one.
   */
  const [saved, setSaved] = useState<{ basedOn: typeof data; value: InstructorConfirmationRules } | null>(null);
  // A newer load replaces what the last save answered.
  const current = saved && saved.basedOn === data ? saved.value : data;
  const rules = current?.rules ?? null;
  const { settings } = useInstructorConfirmationSettings(canSeeGeneral);
  const { call: replaceRules, isLoading: isSaving } = useCallablePromise(
    (next: Array<InstructorConfirmationRuleInput>) =>
      DansshipAPI.instructorConfirmationAdmin.replaceRules(instructorProfileId, next),
  );

  const [dialog, setDialog] = useState<{ draft: ConfirmationRuleDraft; editingKey: string | null } | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<InstructorConfirmationRule | null>(null);

  const dayName = (weekday: number) => t(`common:days.${CONFIRMATION_WEEKDAY_KEYS[weekday]}`);
  const ruleTitle = (rule: InstructorConfirmationRuleInput) =>
    t('instructorConfirmation:card.ruleTitle', {
      day: dayName(rule.weekday),
      part: t(`instructorConfirmation:parts.${rule.day_part}`),
    });
  const ruleWhen = (rule: InstructorConfirmationRule) => {
    if (rule.timing === 'lead') {
      return t('instructorConfirmation:card.whenLead', { lead: formatConfirmationLead(rule.lead_minutes ?? 0) });
    }

    const time = formatConfirmationClock(rule.send_time ?? '00:00');

    return rule.days_before === 1
      ? t('instructorConfirmation:card.whenFixedPreviousDay', { time })
      : t('instructorConfirmation:card.whenFixedSameDay', { time });
  };

  const save = async (next: Array<InstructorConfirmationRuleInput>) => {
    const result = await replaceRules(next);

    if (!result.ok) {
      return result.error;
    }

    setSaved({ basedOn: data, value: result.data });

    return null;
  };

  const saveDraft = async (draft: ConfirmationRuleDraft) => {
    if (!rules || !dialog) return;

    setDialogError(null);
    const failure = await save(applyConfirmationDraft(rules, draft, dialog.editingKey));

    if (failure) {
      setDialogError(t(instructorConfirmationErrorKey(failure, 'instructorConfirmation:card.saveError')));

      return;
    }

    toast.success(t('instructorConfirmation:card.saved', { count: expandConfirmationDraft(draft).length }));
    setDialog(null);
  };

  const confirmRemove = async () => {
    if (!rules || !removing) return;

    const failure = await save(removeConfirmationRule(rules, confirmationRuleKey(removing.weekday, removing.day_part)));

    if (failure) {
      toast.error(t(instructorConfirmationErrorKey(failure, 'instructorConfirmation:card.saveError')));

      return;
    }

    toast.success(t('instructorConfirmation:card.removed'));
    setRemoving(null);
  };

  const notFound = instructorConfirmationErrorCode(error) === 'INSTRUCTOR_PROFILE_NOT_FOUND';
  const minStudents = current?.min_students ?? 1;

  return (
    <div className='grid gap-2'>
      <h6 className='text-xs uppercase tracking-[0.06em] text-muted-foreground'>
        {t('instructorConfirmation:card.title')}
      </h6>
      <div className='rounded-md border bg-white/50'>
        {isLoading && !rules ? (
          <div className='flex flex-col gap-3 p-4' aria-busy='true'>
            <span className='text-[13px] text-muted-foreground'>{t('instructorConfirmation:card.loading')}</span>
            <div className='h-3.5 w-3/5 animate-pulse rounded-md bg-muted' />
            <div className='h-3.5 w-5/6 animate-pulse rounded-md bg-muted' />
          </div>
        ) : error ? (
          <div role='alert' className='flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-alert-700'>
            <span>
              {t(notFound ? 'errors:codes.INSTRUCTOR_PROFILE_NOT_FOUND' : 'instructorConfirmation:card.loadError')}
            </span>
            {notFound ? null : (
              <Button color='primary' variant='outlined' size='small' type='button' onClick={() => void reload()}>
                {t('instructorConfirmation:card.retry')}
              </Button>
            )}
          </div>
        ) : rules ? (
          <>
            {canSeeGeneral && settings ? (
              <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-3.5 text-sm'>
                <p>
                  <span className='text-muted-foreground'>{t('instructorConfirmation:card.generalLabel')}</span>{' '}
                  {t('instructorConfirmation:card.generalSummary', {
                    morning: formatConfirmationLead(settings.morning_lead_minutes),
                    afternoon: formatConfirmationLead(settings.afternoon_lead_minutes),
                  })}
                </p>
                <Link
                  to={PageURLS.admin.reportsTab('notifications')}
                  viewTransition
                  className='font-medium text-primary underline underline-offset-3'
                >
                  {t('instructorConfirmation:card.generalLink')}
                </Link>
              </div>
            ) : null}

            {rules.length === 0 ? (
              <div className='flex items-center gap-2.5 px-4 py-4.5 text-sm text-muted-foreground'>
                <LuClock className='size-4.5 shrink-0' aria-hidden />
                <span>{t('instructorConfirmation:card.empty')}</span>
              </div>
            ) : (
              rules.map(rule => {
                const title = ruleTitle(rule);

                return (
                  <div
                    key={rule.id}
                    className='flex flex-col gap-2 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3'
                  >
                    <div className='flex min-w-0 flex-col gap-1'>
                      <div className='flex flex-wrap items-center gap-2 text-sm font-semibold'>
                        <span>{title}</span>
                        <Badge variant='outlineWarning' size='small'>
                          {t('instructorConfirmation:card.autoCancel')}
                        </Badge>
                      </div>
                      <span className='text-sm text-gray-700'>→ {ruleWhen(rule)}</span>
                    </div>
                    <div className='-ml-2 flex shrink-0 gap-1 sm:ml-0'>
                      <Button
                        color='primary'
                        variant='text'
                        size='small'
                        type='button'
                        aria-label={t('instructorConfirmation:card.editLabel', { title })}
                        disabled={isSaving}
                        onClick={() => {
                          setDialogError(null);
                          setDialog({
                            draft: draftFromConfirmationRule(rule),
                            editingKey: confirmationRuleKey(rule.weekday, rule.day_part),
                          });
                        }}
                      >
                        {t('instructorConfirmation:card.edit')}
                      </Button>
                      <Button
                        color='alert'
                        variant='text'
                        size='small'
                        type='button'
                        aria-label={t('instructorConfirmation:card.removeLabel', { title })}
                        disabled={isSaving}
                        onClick={() => setRemoving(rule)}
                      >
                        {t('instructorConfirmation:card.remove')}
                      </Button>
                    </div>
                  </div>
                );
              })
            )}

            <div className='flex flex-wrap items-center justify-between gap-3 border-t bg-gray-50/60 px-4 py-3'>
              <p className='flex-[1_1_280px] text-[13px] text-muted-foreground'>
                {rules.length > 0
                  ? t('instructorConfirmation:card.footnote', { count: minStudents })
                  : t('instructorConfirmation:card.emptyFootnote')}
              </p>
              <Button
                color='primary'
                variant='outlined'
                size='small'
                type='button'
                className='w-full sm:w-auto'
                disabled={isSaving}
                onClick={() => {
                  setDialogError(null);
                  setDialog({ draft: EMPTY_CONFIRMATION_DRAFT, editingKey: null });
                }}
              >
                {t('instructorConfirmation:card.add')}
              </Button>
            </div>
          </>
        ) : null}
      </div>

      {dialog && rules ? (
        <ConfirmationRuleDialog
          open
          instructorName={instructorName}
          initialDraft={dialog.draft}
          editingKey={dialog.editingKey}
          rules={rules}
          isSaving={isSaving}
          errorMessage={dialogError}
          onOpenChange={open => {
            if (!open) setDialog(null);
          }}
          onSave={draft => void saveDraft(draft)}
        />
      ) : null}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={open => {
          if (!open) setRemoving(null);
        }}
        onConfirm={confirmRemove}
        title={t('instructorConfirmation:remove.title')}
        description={
          removing
            ? t('instructorConfirmation:remove.description', {
                rule: `${ruleTitle(removing)} → ${ruleWhen(removing)}`,
              })
            : undefined
        }
        confirmLabel={t('instructorConfirmation:remove.confirm')}
        cancelLabel={t('instructorConfirmation:remove.cancel')}
        confirmVariant='destructive'
        isLoading={isSaving}
      />
    </div>
  );
}
