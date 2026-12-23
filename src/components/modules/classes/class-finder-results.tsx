import { format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ClassBookingContextProps } from './booking-calendar';
import { BookingClassList } from './booking-class-list';
import { BookingModal } from './booking-modal';
import { ClassUsualDays } from './class-usual-days';
import { ClassesCardsSkeleton } from './classes-calendar-skeleton';
import { useClassPanel } from './use-class-panel';

import { SectionEmpty } from '@components/containers';
import { DansshipAPI, PublishedClass } from '@core/api';
import { ClassFinderSelection, groupClassesByDate, toColombiaDateKey } from '@helpers';
import { useDateLocale } from '@hooks';

interface ClassFinderResultsProps extends ClassBookingContextProps {
  selection: ClassFinderSelection;
  onClear: () => void;
}

/** Every published date of the chosen type or class, without changing weeks (ADR-080). */
export function ClassFinderResults({
  selection,
  onClear,
  myBookings,
  onBookingChange,
  attendeeOptions = [],
  ...booking
}: ClassFinderResultsProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const [classes, setClasses] = useState<Array<PublishedClass> | null>(null);
  const [hasError, setHasError] = useState(false);
  const classIds = selection.classes.map(item => item.id).join(',');

  const reload = useCallback(async () => {
    const { ok, data } = await DansshipAPI.schedules.getUpcomingClasses(classIds.split(','));

    if (!ok || !data) return null;

    setClasses(data);
    setHasError(false);

    return data;
  }, [classIds]);
  const { openClass, seatAlerts, panelProps } = useClassPanel({ reload, onBookingChange });

  useEffect(() => {
    let isCurrent = true;

    setClasses(null);
    setHasError(false);
    void DansshipAPI.schedules
      .getUpcomingClasses(classIds.split(','))
      .catch(() => null)
      .then(response => {
        if (!isCurrent) return;

        if (response?.ok && response.data) {
          setClasses(response.data);
        } else {
          setHasError(true);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [classIds]);

  const days = useMemo(() => groupClassesByDate(classes ?? []), [classes]);
  const today = toColombiaDateKey(new Date());
  const dayTitle = (day: string) => {
    const title = format(parseISO(day), t('classes:finder.dayFormat'), { locale });

    return day === today
      ? t('classes:finder.todayTitle', { day: title })
      : `${title.charAt(0).toUpperCase()}${title.slice(1)}`;
  };

  return (
    <section className='grid gap-6' aria-busy={!classes && !hasError}>
      <header role='status'>
        <h3 className='m-0 text-primary'>{selection.name}</h3>
        {classes && <p className='m-0'>{t('classes:finder.count', { count: classes.length })}</p>}
      </header>

      {hasError ? (
        <SectionEmpty message={t('bookings:calendarLoadError')} />
      ) : !classes ? (
        <ClassesCardsSkeleton />
      ) : (
        <>
          <ClassUsualDays key={classIds} classes={selection.classes} defaultOpen={classes.length === 0} />
          {days.map(({ day, classes: dayClasses }) => (
            <section key={day} className='grid gap-3 pb-6'>
              <h4 className='m-0'>{dayTitle(day)}</h4>
              <BookingClassList
                classes={dayClasses}
                myBookings={myBookings}
                canBookForOthers={attendeeOptions.length > 0}
                hasSeatAlert={seatAlerts.isActive}
                onSelect={openClass}
              />
            </section>
          ))}
        </>
      )}

      <Button type='button' color='primary' variant='text' className='min-h-11 justify-self-center' onClick={onClear}>
        {t('classes:finder.seeCalendar')}
      </Button>

      <BookingModal {...booking} {...panelProps} attendeeOptions={attendeeOptions} />
    </section>
  );
}
