import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { formatMoney } from './report-date-range';

import {
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Textarea,
} from '@components/ui';
import {
  type AccountDeletionCase,
  CONFIRMABLE_MATTERS,
  DansshipAPI,
  type DeletionMatter,
  type DeletionMatterCode,
} from '@core/api';
import { apiErrorMessage, cn, formatCalendarDay, toColombiaDateKey } from '@helpers';

import type { TFunction } from 'i18next';

const NOTE_MAX_LENGTH = 1000;

/** «Cuota de evento: $45.000», «Evento por ocurrir · hasta el 5 de enero de 2027». */
export function matterTag(matter: DeletionMatter, t: TFunction): string {
  const name = t(`reports:accountDeletions.matters.${matter.code}.name`);

  if (matter.ends_on) {
    return t('reports:accountDeletions.until', { name, day: formatCalendarDay(matter.ends_on, 'es') });
  }

  return matter.amount ? `${name}: ${formatMoney(matter.amount)}` : name;
}

export function caseDeadline(item: AccountDeletionCase, t: TFunction): string {
  if (item.completed_at) {
    return t('reports:accountDeletions.solvedOn', {
      day: formatCalendarDay(toColombiaDateKey(item.completed_at), 'es'),
    });
  }

  if (!item.due_on) return '';

  return t(`reports:accountDeletions.${item.is_overdue ? 'expired' : 'due'}`, {
    day: formatCalendarDay(item.due_on, 'es'),
  });
}

interface AccountDeletionCaseDialogProps {
  item: AccountDeletionCase;
  onClose: () => void;
  onResolved: () => void;
}

/** One case: what is pending, how to solve it and the note that closes it. Closing it erases the last data. */
export function AccountDeletionCaseDialog({ item, onClose, onResolved }: AccountDeletionCaseDialogProps) {
  const { t } = useTranslation();
  const [confirmed, setConfirmed] = useState<Array<DeletionMatterCode>>([]);
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const isOpen = item.status !== 'completed';
  const isConfirmable = ({ code }: DeletionMatter) => CONFIRMABLE_MATTERS.includes(code);
  // Cleared by itself since the request: shown so nothing is overlooked (a cancelled event).
  const cleared = isOpen
    ? item.initial_matters.filter(({ code }) => !item.matters.some(matter => matter.code === code))
    : [];
  const canResolve =
    Boolean(note.trim()) && item.matters.every(matter => isConfirmable(matter) && confirmed.includes(matter.code));

  const resolve = async () => {
    setIsSaving(true);
    setFailure(null);

    const saved = await DansshipAPI.accountDeletionAdmin.resolve(item.id, {
      note: note.trim(),
      confirmed_matters: confirmed,
    });

    setIsSaving(false);

    if (saved.ok) {
      toast.success(t('reports:accountDeletions.resolvedToast'));
      onResolved();
    } else {
      setFailure(apiErrorMessage(saved.error, t('reports:accountDeletions.resolveFailed')));
    }
  };

  return (
    <Dialog open onOpenChange={open => !open && !isSaving && onClose()}>
      <DialogContent
        className='max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-xl'
        data-sentry-mask
      >
        <DialogHeader className='pr-8 text-left'>
          <DialogTitle className='m-0 text-xl leading-snug text-primary wrap-anywhere'>{item.full_name}</DialogTitle>
          <DialogDescription className='m-0 wrap-anywhere'>
            {[item.email, item.phone].filter(Boolean).join(' · ') || t('reports:accountDeletions.noContact')}
          </DialogDescription>
          <p className={cn('m-0 text-sm text-muted-foreground', item.is_overdue && 'font-semibold text-alert-700')}>
            {caseDeadline(item, t)}
          </p>
        </DialogHeader>

        <ul className='m-0 grid list-none gap-3 p-0'>
          {item.matters.map(matter => (
            <li
              key={matter.code}
              className='flex items-start gap-3 rounded-xl border border-border px-3.5 py-3 text-sm'
            >
              {isOpen && isConfirmable(matter) ? (
                <Checkbox
                  id={`matter-${matter.code}`}
                  className='mt-0.5 size-5'
                  checked={confirmed.includes(matter.code)}
                  onCheckedChange={value =>
                    setConfirmed(list =>
                      value === true ? [...list, matter.code] : list.filter(code => code !== matter.code),
                    )
                  }
                />
              ) : null}
              <div className='min-w-0'>
                <Label htmlFor={`matter-${matter.code}`} className='leading-snug font-semibold'>
                  {matterTag(matter, t)}
                </Label>
                {isOpen ? (
                  <p className='m-0 text-muted-foreground'>
                    {t(`reports:accountDeletions.matters.${matter.code}.how`)}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        {isOpen && !item.matters.length ? (
          <p className='m-0 text-sm'>{t('reports:accountDeletions.readyToClose')}</p>
        ) : null}
        {cleared.length ? (
          <p className='m-0 text-sm text-muted-foreground'>
            {t('reports:accountDeletions.cleared', {
              names: cleared.map(({ code }) => t(`reports:accountDeletions.matters.${code}.name`)).join(', '),
            })}
          </p>
        ) : null}

        {isOpen ? (
          <>
            <div className='grid gap-1.5'>
              <Label htmlFor='deletion-note'>{t('reports:accountDeletions.note')}</Label>
              <Textarea
                id='deletion-note'
                rows={3}
                maxLength={NOTE_MAX_LENGTH}
                placeholder={t('reports:accountDeletions.notePlaceholder')}
                value={note}
                onChange={event => setNote(event.target.value)}
              />
            </div>
            <p className='m-0 text-sm text-muted-foreground'>{t('reports:accountDeletions.warning')}</p>
            {failure ? (
              <p role='alert' className='m-0 text-sm text-alert-700'>
                {failure}
              </p>
            ) : null}
            <DialogFooter>
              <Button color='primary' variant='text' className='min-h-11' disabled={isSaving} onClick={onClose}>
                {t('reports:accountDeletions.cancel')}
              </Button>
              <Button
                color='primary'
                className='min-h-11'
                isLoading={isSaving}
                disabled={!canResolve || isSaving}
                onClick={() => void resolve()}
              >
                {t('reports:accountDeletions.resolve')}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <div className='grid gap-1 text-sm'>
            {item.resolution_note ? <p className='m-0 wrap-anywhere'>{item.resolution_note}</p> : null}
            {item.resolved_by_name ? (
              <p className='m-0 text-muted-foreground'>
                {t('reports:accountDeletions.solvedBy', { name: item.resolved_by_name })}
              </p>
            ) : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
