import { addDays, format } from 'date-fns';
import { toCapitalize } from 'polpo/helpers';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronDown } from 'react-icons/lu';

import { ClassFinderClass } from '@core/api';
import { cn, groupUsualSlotsByWeekday } from '@helpers';
import { useDateLocale } from '@hooks';

/** Any Sunday: ISO weekday 1 (Monday) is the day after it. */
const A_SUNDAY = new Date(2026, 0, 4);

interface ClassUsualDaysProps {
  classes: Array<ClassFinderClass>;
  /** Open when there is no published date to show. */
  defaultOpen: boolean;
}

/** Days and times in which the classes are usually given, worked out by the API (ADR-080). */
export function ClassUsualDays({ classes, defaultOpen }: ClassUsualDaysProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const withUsualDays = classes.filter(item => item.usual_slots.length > 0);

  if (withUsualDays.length === 0) return null;

  return (
    <section className='grid rounded-2xl bg-secondary/20 px-4 py-1'>
      <button
        type='button'
        aria-expanded={isOpen}
        onClick={() => setIsOpen(open => !open)}
        className='flex min-h-12 cursor-pointer items-center justify-between text-left font-bold text-primary outline-primary focus-visible:outline-2 focus-visible:outline-offset-2'
      >
        {t('classes:finder.usualDays')}
        <LuChevronDown className={cn('size-5 transition-transform', isOpen && 'rotate-180')} aria-hidden />
      </button>
      {isOpen && (
        <section className='grid gap-3 pb-4'>
          {withUsualDays.map(item => (
            <section key={item.id} className='grid gap-0.5 border-t border-primary/15 pt-3 first:border-t-0 first:pt-0'>
              {classes.length > 1 && <p className='m-0 font-semibold text-primary'>{item.name}</p>}
              {groupUsualSlotsByWeekday(item.usual_slots).map(({ weekday, times }) => (
                <p key={weekday} className='m-0'>
                  {t('classes:finder.usualLine', {
                    day: toCapitalize(format(addDays(A_SUNDAY, weekday), 'EEEE', { locale })),
                    times: new Intl.ListFormat('es').format(times),
                  })}
                </p>
              ))}
            </section>
          ))}
          <small className='m-0'>{t('classes:finder.usualNote')}</small>
        </section>
      )}
    </section>
  );
}
