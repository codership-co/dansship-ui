import { Button } from 'polpo/components';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuCircleAlert, LuTriangleAlert } from 'react-icons/lu';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@components/ui';
import {
  CONFIRMATION_LEAD_OPTIONS,
  CONFIRMATION_TIME_OPTIONS,
  CONFIRMATION_WEEKDAY_KEYS,
  type ConfirmationPartSelection,
  type ConfirmationRuleDraft,
  conflictingConfirmationCombos,
  expandConfirmationDraft,
  formatConfirmationClock,
  formatConfirmationLead,
  type InstructorConfirmationRuleInput,
  previewConfirmationSend,
} from '@core/api';
import { cn } from '@helpers';

const PART_OPTIONS: ReadonlyArray<ConfirmationPartSelection> = ['morning', 'afternoon', 'both'];

interface ConfirmationRuleDialogProps {
  open: boolean;
  instructorName: string;
  initialDraft: ConfirmationRuleDraft;
  /** Key of the exception being edited; null when adding. */
  editingKey: string | null;
  rules: ReadonlyArray<InstructorConfirmationRuleInput>;
  isSaving: boolean;
  /** Message of the last API error, shown above the buttons. */
  errorMessage: string | null;
  onOpenChange: (open: boolean) => void;
  onSave: (draft: ConfirmationRuleDraft) => void;
}

function SegmentButton({
  pressed,
  onClick,
  label,
  hint,
}: {
  pressed: boolean;
  onClick: () => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type='button'
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'flex min-h-11 flex-col items-center justify-center gap-px rounded-lg px-1.5 py-1 text-sm font-medium text-gray-700',
        pressed && 'bg-white font-semibold text-primary shadow-sm',
      )}
    >
      {label}
      {hint ? <small className='text-[11px] font-normal text-muted-foreground'>{hint}</small> : null}
    </button>
  );
}

/** Add or edit one exception; a draft may cover several days and both day parts. */
export function ConfirmationRuleDialog({
  open,
  instructorName,
  initialDraft,
  editingKey,
  rules,
  isSaving,
  errorMessage,
  onOpenChange,
  onSave,
}: ConfirmationRuleDialogProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<ConfirmationRuleDraft>(initialDraft);

  useEffect(() => {
    if (open) {
      setDraft(initialDraft);
    }
  }, [open, initialDraft]);

  const patch = (changes: Partial<ConfirmationRuleDraft>) => setDraft(current => ({ ...current, ...changes }));
  const dayName = (weekday: number) => t(`common:days.${CONFIRMATION_WEEKDAY_KEYS[weekday]}`);
  const partName = (part: ConfirmationPartSelection) => t(`instructorConfirmation:parts.${part}`);

  const toggleDay = (weekday: number) =>
    patch({
      weekdays: draft.weekdays.includes(weekday)
        ? draft.weekdays.filter(day => day !== weekday)
        : [...draft.weekdays, weekday],
    });

  const previews = useMemo(() => {
    const combos = expandConfirmationDraft(draft);
    const firstDay = combos[0]?.weekday;

    if (firstDay === undefined) {
      return [];
    }

    return combos
      .filter(combo => combo.weekday === firstDay)
      .map(combo => previewConfirmationSend(combo.weekday, combo.dayPart, draft));
  }, [draft]);

  const conflicts = conflictingConfirmationCombos(rules, draft, editingKey);
  const noDays = draft.weekdays.length === 0;
  const sortedDays = [...draft.weekdays].sort((a, b) => a - b);

  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (isSaving && !next) return;

        onOpenChange(next);
      }}
    >
      <DialogContent className='max-h-[calc(100%-2rem)] overflow-y-auto sm:max-w-140'>
        <DialogHeader>
          <DialogTitle>
            {t(editingKey ? 'instructorConfirmation:dialog.editTitle' : 'instructorConfirmation:dialog.addTitle')}
          </DialogTitle>
          <DialogDescription>
            {t('instructorConfirmation:dialog.description', { name: instructorName })}
          </DialogDescription>
        </DialogHeader>

        <div className='grid gap-5'>
          <div className='grid gap-1.5'>
            <span id='confirmation-days' className='text-sm font-medium'>
              {t('instructorConfirmation:dialog.days')}
            </span>
            <div className='grid grid-cols-7 gap-1 sm:gap-1.5' role='group' aria-labelledby='confirmation-days'>
              {CONFIRMATION_WEEKDAY_KEYS.map((key, weekday) => {
                const pressed = draft.weekdays.includes(weekday);

                return (
                  <button
                    key={key}
                    type='button'
                    aria-pressed={pressed}
                    aria-label={dayName(weekday)}
                    title={dayName(weekday)}
                    onClick={() => toggleDay(weekday)}
                    className={cn(
                      'min-h-11 rounded-[10px] border border-border bg-white text-sm font-semibold',
                      pressed && 'border-primary bg-primary text-primary-foreground',
                    )}
                  >
                    {t(`instructorConfirmation:shortDays.${key}`)}
                  </button>
                );
              })}
            </div>
            <span className={cn('text-[13px] text-muted-foreground', noDays && 'text-alert-600')}>
              {noDays ? t('instructorConfirmation:dialog.noDays') : sortedDays.map(dayName).join(', ')}
            </span>
          </div>

          <div className='grid gap-1.5'>
            <span id='confirmation-part' className='text-sm font-medium'>
              {t('instructorConfirmation:dialog.part')}
            </span>
            <div
              className='grid grid-cols-3 gap-1 rounded-[10px] bg-gray-200/50 p-1'
              role='group'
              aria-labelledby='confirmation-part'
            >
              {PART_OPTIONS.map(part => (
                <SegmentButton
                  key={part}
                  pressed={draft.part === part}
                  onClick={() => patch({ part })}
                  label={partName(part)}
                  hint={t(`instructorConfirmation:parts.${part}Hint`)}
                />
              ))}
            </div>
          </div>

          <div className='grid gap-2' role='radiogroup' aria-labelledby='confirmation-when'>
            <span id='confirmation-when' className='text-sm font-medium'>
              {t('instructorConfirmation:dialog.when')}
            </span>

            <div
              className={cn(
                'grid gap-3 rounded-[10px] border border-border bg-white px-4 py-3.5',
                draft.timing === 'lead' && 'border-primary ring-1 ring-primary',
              )}
            >
              <label className='flex cursor-pointer items-start gap-2.5 text-sm font-medium'>
                <input
                  type='radio'
                  name='confirmation-timing'
                  className='mt-0.5 size-4.5 accent-primary'
                  checked={draft.timing === 'lead'}
                  onChange={() => patch({ timing: 'lead' })}
                />
                {t('instructorConfirmation:dialog.lead')}
              </label>
              {draft.timing === 'lead' ? (
                <div className='grid gap-1.5 sm:max-w-65 sm:pl-7'>
                  <Label htmlFor='confirmation-lead' className='text-[13px] font-normal text-muted-foreground'>
                    {t('instructorConfirmation:dialog.leadField')}
                  </Label>
                  <Select
                    value={String(draft.leadMinutes)}
                    onValueChange={value => value && patch({ leadMinutes: Number(value) })}
                  >
                    <SelectTrigger id='confirmation-lead'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CONFIRMATION_LEAD_OPTIONS.map(minutes => (
                        <SelectItem key={minutes} value={String(minutes)}>
                          {formatConfirmationLead(minutes)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
            </div>

            <div
              className={cn(
                'grid gap-3 rounded-[10px] border border-border bg-white px-4 py-3.5',
                draft.timing === 'fixed_time' && 'border-primary ring-1 ring-primary',
              )}
            >
              <label className='flex cursor-pointer items-start gap-2.5 text-sm font-medium'>
                <input
                  type='radio'
                  name='confirmation-timing'
                  className='mt-0.5 size-4.5 accent-primary'
                  checked={draft.timing === 'fixed_time'}
                  onChange={() => patch({ timing: 'fixed_time' })}
                />
                {t('instructorConfirmation:dialog.fixed')}
              </label>
              {draft.timing === 'fixed_time' ? (
                <div className='grid gap-2.5 sm:grid-cols-2 sm:pl-7'>
                  <div className='grid gap-1.5'>
                    <Label htmlFor='confirmation-time' className='text-[13px] font-normal text-muted-foreground'>
                      {t('instructorConfirmation:dialog.timeField')}
                    </Label>
                    <Select value={draft.sendTime} onValueChange={value => value && patch({ sendTime: value })}>
                      <SelectTrigger id='confirmation-time'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CONFIRMATION_TIME_OPTIONS.map(time => (
                          <SelectItem key={time} value={time}>
                            {formatConfirmationClock(time)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className='grid gap-1.5'>
                    <span id='confirmation-send-day' className='text-[13px] text-muted-foreground'>
                      {t('instructorConfirmation:dialog.sendDay')}
                    </span>
                    <div
                      className='grid grid-cols-2 gap-1 rounded-[10px] bg-gray-200/50 p-1'
                      role='group'
                      aria-labelledby='confirmation-send-day'
                    >
                      <SegmentButton
                        pressed={draft.daysBefore === 0}
                        onClick={() => patch({ daysBefore: 0 })}
                        label={t('instructorConfirmation:dialog.sameDay')}
                      />
                      <SegmentButton
                        pressed={draft.daysBefore === 1}
                        onClick={() => patch({ daysBefore: 1 })}
                        label={t('instructorConfirmation:dialog.previousDay')}
                      />
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div
            className='grid gap-1.5 rounded-[10px] border border-primary-100 bg-primary-50 px-4 py-3.5'
            aria-live='polite'
          >
            <b className='text-xs font-semibold uppercase tracking-[0.06em] text-primary'>
              {t('instructorConfirmation:dialog.previewTitle')}
            </b>
            {previews.length === 0 ? (
              <p className='text-sm text-gray-800'>{t('instructorConfirmation:dialog.previewEmpty')}</p>
            ) : (
              previews.map(preview => (
                <p key={preview.dayPart} className='text-sm text-gray-800'>
                  {t(
                    preview.previousDay
                      ? 'instructorConfirmation:dialog.previewPreviousDay'
                      : draft.timing === 'lead'
                        ? 'instructorConfirmation:dialog.previewLead'
                        : 'instructorConfirmation:dialog.previewSameDay',
                    {
                      day: dayName(preview.weekday).toLowerCase(),
                      sendDay: dayName(preview.sendWeekday).toLowerCase(),
                      classTime: formatConfirmationClock(preview.classTime),
                      sendTime: formatConfirmationClock(preview.sendTime),
                    },
                  )}
                </p>
              ))
            )}
            {previews.some(preview => preview.afterFirstClass) ? (
              <p className='text-[13px] text-gray-600'>{t('instructorConfirmation:dialog.previewAfterClass')}</p>
            ) : sortedDays.length > 1 ? (
              <p className='text-[13px] text-gray-600'>{t('instructorConfirmation:dialog.previewManyDays')}</p>
            ) : null}
          </div>

          {conflicts.length > 0 ? (
            <div
              role='status'
              className='flex items-start gap-2.5 rounded-md border border-warning-600 bg-warning-50 px-3.5 py-3 text-sm text-warning-900'
            >
              <LuTriangleAlert className='mt-0.5 size-4.5 shrink-0' aria-hidden />
              <span>
                {t('instructorConfirmation:dialog.replaces', {
                  list: conflicts
                    .map(combo =>
                      t('instructorConfirmation:card.ruleTitle', {
                        day: dayName(combo.weekday),
                        part: partName(combo.dayPart),
                      }),
                    )
                    .join(', '),
                })}
              </span>
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role='alert'
              className='flex items-start gap-2.5 rounded-md border border-alert-300 bg-alert-50 px-3.5 py-3 text-sm text-alert-800'
            >
              <LuCircleAlert className='mt-0.5 size-4.5 shrink-0' aria-hidden />
              <span>{errorMessage}</span>
            </div>
          ) : null}
        </div>

        <DialogFooter className='flex-col-reverse gap-2 sm:flex-row'>
          <Button
            color='primary'
            variant='outlined'
            type='button'
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            {t('instructorConfirmation:dialog.cancel')}
          </Button>
          <Button
            color='primary'
            variant='solid'
            type='button'
            disabled={noDays || isSaving}
            onClick={() => onSave(draft)}
          >
            {t(isSaving ? 'instructorConfirmation:dialog.saving' : 'instructorConfirmation:dialog.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
