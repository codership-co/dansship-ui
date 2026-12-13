import { Button } from 'polpo/components';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import {
  buildUpcomingMonthKeys,
  formatLongDay,
  formatMonthLabel,
  parseMonthKey,
  toMonthKey,
} from './adjustment-months';
import {
  addCut,
  canAddCut,
  describeDraft,
  draftFromCuts,
  draftPayload,
  isDraftValid,
  monthLastDay,
  nextMonthStart,
  suggestedDraft,
  type CutDraft,
  type CutDraftError,
  type CutDraftRow,
} from './month-cuts-draft';

import { SpinnerLoader } from '@components/loaders';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@components/ui';
import { DANSSHIP_ERROR_CODE, DansshipAPI, DansshipAPIError, type MonthCuts } from '@core/api';
import { useDateLocale, usePromise } from '@hooks';

interface MonthCutsDialogProps {
  /** Null to split a month that has no cuts yet. */
  editing: MonthCuts | null;
  configuredMonths: Array<MonthCuts>;
  onClose: () => void;
  onSaved: () => void;
}

/** Mounted only while open, so every opening starts from fresh defaults. */
export function MonthCutsDialog({ editing, configuredMonths, onClose, onSaved }: MonthCutsDialogProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const [monthKey, setMonthKey] = useState(editing ? toMonthKey(editing.year, editing.month) : '');
  const [draft, setDraft] = useState<Array<CutDraft>>(() => (editing ? draftFromCuts(editing) : []));
  const [isSaving, setIsSaving] = useState(false);
  const monthKeys = useMemo(() => buildUpcomingMonthKeys(), []);
  const period = monthKey ? parseMonthKey(monthKey) : null;
  const monthLabel = period ? formatMonthLabel(period.year, period.month, locale) : '';

  const hasCuts = !editing && configuredMonths.some(item => toMonthKey(item.year, item.month) === monthKey);
  const needsCheck = !editing && period !== null && !hasCuts;
  const {
    response: checkResponse,
    isLoading: isChecking,
    reFetch: recheck,
  } = usePromise(() => DansshipAPI.instructorPaymentsAdmin.getMonthCuts(period!.year, period!.month), needsCheck, [
    monthKey,
  ]);
  const checked =
    checkResponse?.ok &&
    checkResponse.data &&
    toMonthKey(checkResponse.data.year, checkResponse.data.month) === monthKey
      ? checkResponse.data
      : null;
  const checkFailed = needsCheck && !isChecking && Boolean(checkResponse) && !checkResponse?.ok;
  const hasDocuments = needsCheck && checked?.has_documents === true;
  const frozen = editing?.has_documents === true;
  const canEdit = period !== null && (editing !== null || (needsCheck && checked !== null && !hasDocuments));

  const rows = period && canEdit ? describeDraft(period.year, period.month, draft) : [];
  const isValid = isDraftValid(rows);
  const closesEarly =
    period !== null && isValid && rows[rows.length - 1].opens < nextMonthStart(period.year, period.month);

  const chooseMonth = (key: string) => {
    const { year, month } = parseMonthKey(key);

    setMonthKey(key);
    setDraft(suggestedDraft(year, month));
  };

  const change = (index: number, values: Partial<CutDraft>) =>
    setDraft(current => current.map((cut, position) => (position === index ? { ...cut, ...values } : cut)));

  const save = async () => {
    if (!period || !isValid) return;

    setIsSaving(true);

    try {
      const result = await DansshipAPI.instructorPaymentsAdmin.saveMonthCuts(
        period.year,
        period.month,
        draftPayload(period.year, period.month, rows),
      );

      if (!result.ok) {
        const inUse =
          result.error instanceof DansshipAPIError &&
          result.error.body.error_code === DANSSHIP_ERROR_CODE.PAYMENT_MONTH_CUTS_IN_USE;

        toast.error(t(inUse ? 'admin:payroll.cuts.inUse' : 'admin:payroll.cuts.dialog.saveFailed'));

        if (inUse) onSaved();

        return;
      }

      toast.success(t('admin:payroll.cuts.dialog.saveSuccess', { month: monthLabel.toLocaleLowerCase('es-CO') }));
      onSaved();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent className='max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>
            {editing
              ? t('admin:payroll.cuts.dialog.editTitle', { month: monthLabel.toLocaleLowerCase('es-CO') })
              : t('admin:payroll.cuts.dialog.newTitle')}
          </DialogTitle>
          <DialogDescription>
            {t(frozen ? 'admin:payroll.cuts.dialog.frozenHint' : 'admin:payroll.cuts.dialog.hint')}
          </DialogDescription>
        </DialogHeader>

        <form
          className='grid gap-4'
          noValidate
          onSubmit={event => {
            event.preventDefault();
            void save();
          }}
        >
          {editing ? null : (
            <div className='grid gap-2'>
              <Label htmlFor='month-cuts-month'>{t('admin:payroll.cuts.dialog.month')}</Label>
              <Select value={monthKey} onValueChange={chooseMonth}>
                <SelectTrigger id='month-cuts-month'>
                  <SelectValue placeholder={t('admin:payroll.cuts.dialog.monthPlaceholder')} />
                </SelectTrigger>
                <SelectContent>
                  {monthKeys.map(key => {
                    const { year, month } = parseMonthKey(key);

                    return (
                      <SelectItem key={key} value={key}>
                        {formatMonthLabel(year, month, locale)}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          )}

          {checkFailed ? (
            <div role='alert' className='grid gap-1 rounded-md border border-warning bg-warning/10 p-3 text-sm'>
              <span>{t('admin:payroll.cuts.dialog.monthFailed')}</span>
              <Button
                color='primary'
                variant='text'
                type='button'
                className='justify-self-start'
                onClick={() => void recheck()}
              >
                {t('admin:payroll.cuts.retry')}
              </Button>
            </div>
          ) : null}
          {hasCuts || hasDocuments ? (
            <div role='alert' className='rounded-md border border-warning bg-warning/10 p-3 text-sm'>
              {t(`admin:payroll.cuts.dialog.${hasCuts ? 'monthHasCuts' : 'monthHasDocuments'}`, { month: monthLabel })}
            </div>
          ) : null}
          {needsCheck && !checked && !checkFailed ? <SpinnerLoader /> : null}

          {period && canEdit ? (
            <div className='grid gap-3'>
              {rows.map((row, index) => (
                <CutFields
                  key={row.number}
                  row={row}
                  lastDay={monthLastDay(period.year, period.month)}
                  frozen={frozen}
                  canDrop={!frozen && rows.length > 1}
                  onChange={values => change(index, values)}
                  onDrop={() => setDraft(current => current.filter((_cut, position) => position !== index))}
                />
              ))}
              {!frozen && canAddCut(period.year, period.month, rows) ? (
                <Button
                  color='primary'
                  variant='text'
                  type='button'
                  className='justify-self-start'
                  onClick={() => setDraft(addCut(period.year, period.month, draft))}
                >
                  {t('admin:payroll.cuts.dialog.add')}
                </Button>
              ) : null}
              {closesEarly ? (
                <div role='status' className='rounded-md border border-warning bg-warning/10 p-3 text-sm'>
                  {t('admin:payroll.cuts.dialog.earlyClose')}
                </div>
              ) : null}
            </div>
          ) : null}

          <DialogFooter>
            <Button color='primary' variant='outlined' type='button' onClick={onClose}>
              {t('admin:payroll.cuts.dialog.cancel')}
            </Button>
            <Button color='primary' variant='solid' type='submit' disabled={!isValid || isSaving}>
              {t('admin:payroll.cuts.dialog.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CutFields({
  row,
  lastDay,
  frozen,
  canDrop,
  onChange,
  onDrop,
}: {
  row: CutDraftRow;
  lastDay: number;
  frozen: boolean;
  canDrop: boolean;
  onChange: (values: Partial<CutDraft>) => void;
  onDrop: () => void;
}) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const endId = `month-cut-end-${row.number}`;
  const opensId = `month-cut-opens-${row.number}`;
  const message = (error: CutDraftError) =>
    t(`admin:payroll.cuts.dialog.errors.${error.key}`, {
      ...error,
      date: 'startDate' in error ? formatLongDay(error.startDate, locale) : undefined,
    });

  return (
    <div className='grid gap-3 rounded-md border border-border p-3'>
      <div className='flex min-h-8 items-center justify-between gap-2'>
        <span className='text-sm font-semibold'>
          {row.hasDays
            ? t('admin:payroll.cuts.label', { number: row.number, startDay: row.startDay, endDay: row.endDay })
            : t('admin:payroll.cuts.name', { number: row.number })}
        </span>
        {canDrop ? (
          <Button
            color='alert'
            variant='text'
            size='small'
            type='button'
            aria-label={t('admin:payroll.cuts.dialog.dropLabel', { number: row.number })}
            onClick={onDrop}
          >
            {t('admin:payroll.cuts.dialog.drop')}
          </Button>
        ) : null}
      </div>
      <div className='grid gap-3 sm:grid-cols-2'>
        <div className='grid content-start gap-2'>
          {row.isLast || frozen ? (
            <>
              <span className='text-sm font-medium'>{t('admin:payroll.cuts.dialog.endDay')}</span>
              <span className='py-2 text-sm'>
                {row.isLast ? t('admin:payroll.cuts.dialog.lastDay', { day: lastDay }) : row.endDay}
              </span>
            </>
          ) : (
            <>
              <Label htmlFor={endId}>{t('admin:payroll.cuts.dialog.endDay')}</Label>
              <Input
                id={endId}
                type='number'
                inputMode='numeric'
                min={row.startDay}
                max={lastDay - 1}
                value={row.endDay}
                onChange={event => onChange({ endDay: event.target.value })}
              />
            </>
          )}
          {row.endError ? (
            <p role='alert' className='m-0 text-small text-alert-600'>
              {message(row.endError)}
            </p>
          ) : null}
        </div>
        <div className='grid content-start gap-2'>
          <Label htmlFor={opensId}>{t('admin:payroll.cuts.dialog.opens')}</Label>
          <Input
            id={opensId}
            type='date'
            value={row.opens}
            onChange={event => onChange({ opens: event.target.value })}
          />
          {row.opensError ? (
            <p role='alert' className='m-0 text-small text-alert-600'>
              {message(row.opensError)}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
