import { format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { QuantityStepper } from './quantity-stepper';
import { type FreeTimes, isFree, type RentalDate, setDate, takenDates, toTimeRange } from './rental-schedule';
import { formatDay, formatDayTitle } from './rental-view';

import { cn, formatColombiaTimeRange } from '@helpers';
import { useDateLocale } from '@hooks';

/** Most dates the API takes in one rental. */
const MAX_DATES = 100;
const DEFAULT_SESSIONS = 4;

interface RentalChosenDatesProps {
  free: FreeTimes;
  dates: Array<RentalDate>;
  tip: string | null;
  onChange: (dates: Array<RentalDate>) => void;
  /** Resolves to false when the free hours of the new dates could not be checked. */
  onRepeat: (date: RentalDate, sessions: number) => Promise<boolean>;
}

const LINK =
  'min-h-11 cursor-pointer rounded-lg px-1.5 text-sm font-semibold text-primary underline focus-visible:outline-2 focus-visible:outline-primary';

export function RentalChosenDates({ free, dates, tip, onChange, onRepeat }: RentalChosenDatesProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const [repeatedDay, setRepeatedDay] = useState<string | null>(null);
  const [sessions, setSessions] = useState(DEFAULT_SESSIONS);
  const [isRepeating, setIsRepeating] = useState(false);
  const taken = takenDates(free, dates);

  const repeat = async (date: RentalDate) => {
    setIsRepeating(true);

    const isAdded = await onRepeat(date, sessions);

    setIsRepeating(false);

    if (isAdded) setRepeatedDay(null);
  };

  return (
    <section
      className='rounded-2xl border border-border px-5 pt-5 pb-2'
      aria-label={t('studioRental:wizard.dates.yours')}
    >
      <h4 className='m-0 mb-3 font-main text-base font-semibold'>{t('studioRental:wizard.dates.yours')}</h4>
      {taken.length > 0 ? (
        <div
          role='alert'
          className='mb-3 grid justify-items-start gap-2.5 rounded-lg border border-alert-800 bg-alert-100 px-3.5 py-3 text-sm font-medium text-alert-800'
        >
          <span>
            {taken.length === 1
              ? t('studioRental:wizard.dates.takenOne', { day: formatDay(taken[0].day, locale) })
              : t('studioRental:wizard.dates.takenMany', { count: taken.length })}
          </span>
          <Button
            type='button'
            color='primary'
            variant='outlined'
            size='small'
            className='min-h-11 bg-white'
            onClick={() => onChange(dates.filter(date => !taken.includes(date)))}
          >
            {t(`studioRental:wizard.dates.${taken.length === 1 ? 'removeTakenOne' : 'removeTakenMany'}`)}
          </Button>
        </div>
      ) : null}
      <ul className='m-0 list-none p-0'>
        {dates.map(date => {
          const day = formatDay(date.day, locale);
          const range = toTimeRange(date);
          const hours = date.end - date.start;
          const isTaken = taken.includes(date);
          const isOpen = repeatedDay === date.day;
          const longer = { ...date, end: date.end + 1 };

          return (
            <li
              key={date.day}
              className={cn(
                'grid items-center gap-x-4 gap-y-2 border-t border-border py-3 sm:grid-cols-[minmax(0,1fr)_auto]',
                isTaken && 'text-alert-800',
              )}
            >
              <div>
                <p className='m-0 text-[15px] font-semibold'>
                  {formatDayTitle(date.day, locale)}
                  {isTaken ? ` · ${t('studioRental:wizard.dates.taken')}` : null}
                </p>
                <p className='m-0 text-sm'>{formatColombiaTimeRange(range.start_time, range.end_time)}</p>
              </div>
              <div className='flex flex-wrap items-center gap-1'>
                <QuantityStepper
                  label={t('studioRental:wizard.dates.duration', { day })}
                  lessLabel={t('studioRental:wizard.dates.lessHour')}
                  moreLabel={t('studioRental:wizard.dates.moreHour')}
                  value={t('studioRental:wizard.dates.hours', { count: hours })}
                  valueClassName='min-w-15'
                  canLess={hours > 1}
                  canMore={isFree(free, longer)}
                  onLess={() => onChange(setDate(dates, date.day, { ...date, end: date.end - 1 }))}
                  onMore={() => onChange(setDate(dates, date.day, longer))}
                />
                <button
                  type='button'
                  className={LINK}
                  aria-expanded={isOpen}
                  aria-label={t('studioRental:wizard.dates.repeatNamed', { day })}
                  onClick={() => setRepeatedDay(isOpen ? null : date.day)}
                >
                  {t('studioRental:wizard.dates.repeat')}
                </button>
                <button
                  type='button'
                  className={LINK}
                  aria-label={t('studioRental:wizard.dates.removeNamed', { day })}
                  onClick={() => onChange(setDate(dates, date.day, null))}
                >
                  {t('studioRental:wizard.dates.remove')}
                </button>
              </div>
              {isOpen ? (
                <div className='flex flex-wrap items-center gap-3 rounded-lg bg-muted p-3 text-foreground sm:col-span-2'>
                  <span className='text-sm font-medium'>
                    {t('studioRental:wizard.dates.repeatEvery', {
                      weekday: format(parseISO(date.day), 'EEEE', { locale }),
                    })}
                  </span>
                  <QuantityStepper
                    label={t('studioRental:wizard.dates.sessionsLabel')}
                    lessLabel={t('studioRental:wizard.dates.lessSession')}
                    moreLabel={t('studioRental:wizard.dates.moreSession')}
                    value={t('studioRental:wizard.dates.sessions', { count: sessions })}
                    valueClassName='min-w-22'
                    canLess={sessions > 2}
                    canMore={dates.length + sessions <= MAX_DATES}
                    onLess={() => setSessions(sessions - 1)}
                    onMore={() => setSessions(sessions + 1)}
                  />
                  <Button
                    type='button'
                    color='primary'
                    variant='solid'
                    size='small'
                    className='min-h-11'
                    isLoading={isRepeating}
                    onClick={() => void repeat(date)}
                  >
                    {t('studioRental:wizard.dates.addDates')}
                  </Button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {tip ? <p className='m-0 mt-1 mb-3 rounded-lg bg-muted px-3.5 py-3 text-sm font-medium'>{tip}</p> : null}
    </section>
  );
}
