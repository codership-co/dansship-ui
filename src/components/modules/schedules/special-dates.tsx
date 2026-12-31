import { format, getISODay, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { HolidayRule } from './holiday-rule';

import { SpinnerLoader } from '@components/loaders';
import {
  Dialog,
  DialogContent,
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
import { DansshipAPI, type ScheduleDayMode, type ScheduleSpecialDay } from '@core/api';
import { colombiaToday } from '@helpers';
import { useDateLocale, useScheduleAction, useSpecialDays } from '@hooks';

const MODES: Array<ScheduleDayMode> = ['normal', 'holiday', 'closed'];
const FIRST_DAYS = 8;
const REASON_MAX_LENGTH = 80;

function ModeSelect({
  id,
  label,
  value,
  disabled,
  onChange,
}: {
  id?: string;
  label?: string;
  value: ScheduleDayMode;
  disabled?: boolean;
  onChange: (mode: ScheduleDayMode) => void;
}) {
  const { t } = useTranslation();

  return (
    <Select value={value} disabled={disabled} onValueChange={mode => onChange(mode as ScheduleDayMode)}>
      <SelectTrigger id={id} aria-label={label} className='min-h-11 min-w-48 flex-1 sm:flex-none'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {MODES.map(mode => (
          <SelectItem key={mode} value={mode}>
            {t(`schedules:dayTag.${mode}`)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** «Festivos y fechas especiales»: what each coming date does with the template (RN-12). */
export function SpecialDates() {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const today = colombiaToday();
  const from = format(today, 'yyyy-MM-dd');
  const { specialDays, hasFailed, reFetch } = useSpecialDays(from, `${today.getFullYear() + 1}-12-31`);
  const { run, isRunning } = useScheduleAction();
  const [showsAll, setShowsAll] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const visible = showsAll ? specialDays : specialDays?.slice(0, FIRST_DAYS);

  const setMode = async (day: ScheduleSpecialDay, mode: ScheduleDayMode) => {
    await run(() => DansshipAPI.scheduleTemplatesAdmin.setSpecialDay(day.date, { mode, reason: day.reason }), {
      success: 'schedules:specialDates.saved',
      failed: 'schedules:templates.failed',
    });
    void reFetch();
  };

  const clear = async (day: ScheduleSpecialDay) => {
    await run(() => DansshipAPI.scheduleTemplatesAdmin.clearSpecialDay(day.date), {
      success: 'schedules:specialDates.removed',
      failed: 'schedules:templates.failed',
    });
    void reFetch();
  };

  const detail = (day: ScheduleSpecialDay) =>
    day.holiday_name
      ? [
          day.holiday_name,
          getISODay(parseISO(day.date)) > 5 ? t('schedules:specialDates.onWeekend') : null,
          day.is_custom ? t('schedules:specialDates.changed') : null,
        ]
      : [day.reason || t('schedules:specialDates.noReason'), t('schedules:specialDates.added')];

  return (
    <section
      className='grid grid-cols-1 gap-4 rounded-lg border border-border bg-white p-4 sm:p-6'
      aria-label={t('schedules:specialDates.title')}
    >
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='min-w-0 flex-[1_1_18rem]'>
          <h3 className='m-0 text-primary'>{t('schedules:specialDates.title')}</h3>
          <p className='m-0 text-sm text-muted-foreground'>{t('schedules:specialDates.help')}</p>
        </div>
        <Button
          color='primary'
          variant='outlined'
          type='button'
          disabled={!specialDays}
          onClick={() => setIsAdding(true)}
        >
          {t('schedules:specialDates.add')}
        </Button>
      </div>

      <HolidayRule />

      {hasFailed ? (
        <p role='alert' className='m-0 text-sm text-muted-foreground'>
          {t('schedules:specialDates.loadFailed')}
        </p>
      ) : null}
      {!specialDays && !hasFailed ? (
        <div className='flex justify-center py-6'>
          <SpinnerLoader />
        </div>
      ) : null}
      {visible?.length ? (
        <ul className='m-0 list-none divide-y divide-border p-0'>
          {visible.map(day => {
            const label = format(parseISO(day.date), 'EEEE d MMM yyyy', { locale });

            return (
              <li key={day.date} className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3'>
                <div className='min-w-0 flex-[1_1_16rem] text-sm'>
                  <p className='m-0 font-semibold'>{label}</p>
                  <p className='m-0 text-muted-foreground'>{detail(day).filter(Boolean).join(' · ')}</p>
                </div>
                <div className='flex w-full items-center gap-2 sm:w-auto'>
                  <ModeSelect
                    label={t('schedules:specialDates.modeOf', { day: label })}
                    value={day.mode}
                    disabled={isRunning}
                    onChange={mode => void setMode(day, mode)}
                  />
                  {day.holiday_name ? null : (
                    <Button
                      color='alert'
                      variant='text'
                      size='small'
                      type='button'
                      disabled={isRunning}
                      onClick={() => void clear(day)}
                    >
                      {t('schedules:specialDates.remove')}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
      {specialDays && specialDays.length > FIRST_DAYS ? (
        <div>
          <Button color='primary' variant='text' size='small' type='button' onClick={() => setShowsAll(all => !all)}>
            {showsAll
              ? t('schedules:specialDates.showLess')
              : t('schedules:specialDates.showAll', { count: specialDays.length })}
          </Button>
        </div>
      ) : null}

      {isAdding && specialDays ? (
        <AddSpecialDateDialog
          minDate={from}
          listed={specialDays.map(day => day.date)}
          onClose={() => setIsAdding(false)}
          onSaved={() => {
            setIsAdding(false);
            // The new date may be further than the first ones.
            setShowsAll(true);
            void reFetch();
          }}
        />
      ) : null}
    </section>
  );
}

interface AddSpecialDateDialogProps {
  minDate: string;
  listed: Array<string>;
  onClose: () => void;
  onSaved: () => void;
}

function AddSpecialDateDialog({ minDate, listed, onClose, onSaved }: AddSpecialDateDialogProps) {
  const { t } = useTranslation();
  const { run, isRunning } = useScheduleAction();
  const [date, setDate] = useState('');
  const [mode, setMode] = useState<ScheduleDayMode>('closed');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const maxDate = `${Number(minDate.slice(0, 4)) + 1}-12-31`;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (!date || listed.includes(date)) {
      setError(t(date ? 'schedules:specialDates.alreadyListed' : 'schedules:specialDates.dateRequired'));

      return;
    }

    const { ok } = await run(
      () => DansshipAPI.scheduleTemplatesAdmin.setSpecialDay(date, { mode, reason: reason.trim() || null }),
      { success: 'schedules:specialDates.created', failed: 'schedules:templates.failed' },
    );

    if (ok) {
      onSaved();
    }
  };

  return (
    <Dialog open onOpenChange={open => !open && !isRunning && onClose()}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader className='pr-8 text-left'>
          <DialogTitle>{t('schedules:specialDates.add')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={event => void handleSubmit(event)} className='grid gap-4'>
          <div className='grid gap-2'>
            <Label htmlFor='special-date'>{t('schedules:specialDates.date')}</Label>
            <Input
              id='special-date'
              type='date'
              min={minDate}
              max={maxDate}
              value={date}
              onChange={event => {
                setDate(event.target.value);
                setError(null);
              }}
            />
            {error ? (
              <p role='alert' className='m-0 text-sm text-destructive'>
                {error}
              </p>
            ) : null}
          </div>
          <div className='grid gap-2'>
            <Label htmlFor='special-date-mode'>{t('schedules:specialDates.mode')}</Label>
            <ModeSelect id='special-date-mode' value={mode} onChange={setMode} />
          </div>
          <div className='grid gap-2'>
            <Label htmlFor='special-date-reason'>{t('schedules:specialDates.reason')}</Label>
            <Input
              id='special-date-reason'
              value={reason}
              maxLength={REASON_MAX_LENGTH}
              placeholder={t('schedules:specialDates.reasonPlaceholder')}
              onChange={event => setReason(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button color='primary' variant='outlined' type='button' disabled={isRunning} onClick={onClose}>
              {t('common:cancel')}
            </Button>
            <Button color='primary' variant='solid' type='submit' disabled={isRunning}>
              {t(isRunning ? 'common:saving' : 'common:save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
