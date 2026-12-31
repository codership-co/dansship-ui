import { format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft, LuArrowRight } from 'react-icons/lu';

import { addCalendarDays, freeHours, type FreeTimes, hourToIso, type RentalDate } from './rental-schedule';
import { formatDayTitle } from './rental-view';

import { SpinnerLoader } from '@components/loaders';
import { cn, formatColombiaTime } from '@helpers';
import { useDateLocale } from '@hooks';

export const DAYS_PER_VIEW = 7;

interface RentalWeekPickerProps {
  firstDay: string;
  canGoBack: boolean;
  free: FreeTimes;
  hasError: boolean;
  dates: Array<RentalDate>;
  onMove: (days: number) => void;
  onRetry: () => void;
  onPick: (day: string, hour: number) => void;
}

/** Free hours of seven days: columns on a wide screen, one day at a time on a phone. */
export function RentalWeekPicker({
  firstDay,
  canGoBack,
  free,
  hasError,
  dates,
  onMove,
  onRetry,
  onPick,
}: RentalWeekPickerProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const [activeDay, setActiveDay] = useState<string | null>(null);
  const days = Array.from({ length: DAYS_PER_VIEW }, (_, index) => addCalendarDays(firstDay, index));
  const lastDay = days[DAYS_PER_VIEW - 1];
  const isLoaded = days.every(day => day in free);
  const withHours = days.filter(day => freeHours(free, day).length > 0);
  const shownDay = withHours.find(day => day === activeDay) ?? withHours[0];
  const sameMonth = firstDay.slice(0, 7) === lastDay.slice(0, 7);

  // eslint-disable-next-line quotes
  const dayAndMonth = (day: string) => format(parseISO(day), "d 'de' MMMM", { locale });
  const weekday = (day: string) => format(parseISO(day), 'EEE', { locale }).replace('.', '');

  const hourButton = (day: string, hour: number) => {
    const label = formatColombiaTime(hourToIso(day, hour));
    const isSelected = dates.some(date => date.day === day && hour >= date.start && hour < date.end);

    return (
      <button
        key={hour}
        type='button'
        aria-pressed={isSelected}
        aria-label={`${formatDayTitle(day, locale)}, ${label}`}
        onClick={() => onPick(day, hour)}
        className={cn(
          'min-h-11 cursor-pointer rounded-lg border px-1 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          isSelected
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-primary-200 bg-white text-primary hover:bg-primary-50',
        )}
      >
        {label}
      </button>
    );
  };

  return (
    <div className='grid gap-3'>
      <div className='flex items-center justify-between gap-2'>
        <Button
          type='button'
          color='primary'
          variant='outlined'
          size='small'
          className='size-11 px-0'
          disabled={!canGoBack}
          aria-label={t('studioRental:wizard.dates.prevWeek')}
          onClick={() => onMove(-DAYS_PER_VIEW)}
        >
          <LuArrowLeft aria-hidden className='mx-auto' />
        </Button>
        <strong className='text-center text-[15px] font-semibold' aria-live='polite'>
          {sameMonth ? Number(firstDay.slice(8)) : dayAndMonth(firstDay)} – {dayAndMonth(lastDay)}
        </strong>
        <Button
          type='button'
          color='primary'
          variant='outlined'
          size='small'
          className='size-11 px-0'
          aria-label={t('studioRental:wizard.dates.nextWeek')}
          onClick={() => onMove(DAYS_PER_VIEW)}
        >
          <LuArrowRight aria-hidden className='mx-auto' />
        </Button>
      </div>

      {isLoaded ? (
        <>
          <div className='hidden grid-cols-7 gap-2 lg:grid'>
            {days.map(day => (
              <div key={day} className='flex min-w-0 flex-col gap-1.5'>
                <p className='m-0 pt-1.5 pb-2 text-center text-xs font-medium capitalize'>
                  {weekday(day)}
                  <strong className='block font-title text-lg'>{Number(day.slice(8))}</strong>
                </p>
                {freeHours(free, day).map(hour => hourButton(day, hour))}
                {freeHours(free, day).length === 0 ? (
                  <span className='text-center text-xs text-muted-foreground'>
                    {t('studioRental:wizard.dates.noHours')}
                  </span>
                ) : null}
              </div>
            ))}
          </div>

          <div className='grid gap-3 lg:hidden'>
            <div className='grid grid-cols-7 gap-1'>
              {days.map(day => {
                const count = freeHours(free, day).length;

                return (
                  <button
                    key={day}
                    type='button'
                    aria-pressed={day === shownDay}
                    aria-label={t('studioRental:wizard.dates.dayHours', { day: formatDayTitle(day, locale), count })}
                    disabled={count === 0}
                    onClick={() => setActiveDay(day)}
                    className={cn(
                      'flex min-h-15 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border text-xs font-medium capitalize focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-default disabled:bg-gray-100 disabled:text-gray-500',
                      day === shownDay
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-white text-foreground',
                    )}
                  >
                    {weekday(day)}
                    <strong className='font-title text-lg leading-none'>{Number(day.slice(8))}</strong>
                  </button>
                );
              })}
            </div>
            {shownDay ? (
              <div className='grid grid-cols-3 gap-2 sm:grid-cols-4'>
                {freeHours(free, shownDay).map(hour => hourButton(shownDay, hour))}
              </div>
            ) : null}
          </div>

          {withHours.length === 0 ? (
            <p className='m-0 rounded-lg bg-muted px-3.5 py-3 text-sm font-medium'>
              {t('studioRental:wizard.dates.weekEmpty')}
            </p>
          ) : null}
        </>
      ) : hasError ? (
        <div role='alert' className='grid justify-items-center gap-3 py-8 text-center'>
          <p className='m-0 text-sm text-alert-800'>{t('studioRental:wizard.dates.loadError')}</p>
          <Button type='button' color='primary' variant='outlined' className='min-h-11' onClick={onRetry}>
            {t('studioRental:wizard.quoteRetry')}
          </Button>
        </div>
      ) : (
        <div className='grid place-content-center py-10'>
          <SpinnerLoader message={t('studioRental:wizard.dates.loading')} />
        </div>
      )}
    </div>
  );
}
