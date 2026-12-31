import { format } from 'date-fns';
import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useDateLocale } from '@hooks';

import type { PendingClass } from '@core/api';

interface PendingClassesProps {
  pending: Array<PendingClass>;
  /** On a phone the list starts folded in one line. */
  isFoldable: boolean;
  isBusy: boolean;
  onAdd: (item: PendingClass) => void;
  onDrop: (item: PendingClass) => void;
}

/** «Clases por resolver»: what the template had and the draft could not create (ADR-092). */
export function PendingClasses({ pending, isFoldable, isBusy, onAdd, onDrop }: PendingClassesProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const [isOpen, setIsOpen] = useState(false);
  const title = t('schedules:pending.title', { count: pending.length });

  if (pending.length === 0) {
    return null;
  }

  return (
    <div className='grid grid-cols-1 gap-2'>
      {isFoldable ? (
        <button
          type='button'
          aria-expanded={isOpen}
          onClick={() => setIsOpen(current => !current)}
          className='flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-left text-sm font-semibold text-amber-900'
        >
          <span>{title}</span>
          <span>{t(isOpen ? 'schedules:pending.hide' : 'schedules:pending.show')}</span>
        </button>
      ) : null}
      {!isFoldable || isOpen ? (
        <section className='rounded-lg border border-amber-300 bg-amber-50 p-4' aria-label={title}>
          {isFoldable ? null : <p className='m-0 text-sm font-semibold'>{title}</p>}
          <p className='m-0 text-sm text-muted-foreground'>{t('schedules:pending.help')}</p>
          <ul className='m-0 mt-2 list-none divide-y divide-amber-200 p-0'>
            {pending.map(item => (
              <li key={item.id} className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 last:pb-0'>
                <div className='min-w-0 flex-[1_1_16rem] text-sm'>
                  <p className='m-0 font-semibold'>{item.class_definition?.name}</p>
                  <p className='m-0 text-muted-foreground'>
                    {format(new Date(item.start_time), 'EEEE d MMM, HH:mm', { locale })} -{' '}
                    {format(new Date(item.end_time), 'HH:mm')} · {item.room?.name} ·{' '}
                    {item.instructor?.full_name || item.instructor?.public_name || t('schedules:instructorTBA')}
                  </p>
                  <p className='m-0 text-amber-800'>{t(`schedules:pending.reasons.${item.reason}`)}</p>
                </div>
                <div className='flex gap-2'>
                  <Button
                    color='primary'
                    variant='outlined'
                    size='small'
                    type='button'
                    disabled={isBusy}
                    onClick={() => onAdd(item)}
                  >
                    {t('schedules:pending.add')}
                  </Button>
                  <Button
                    color='primary'
                    variant='text'
                    size='small'
                    type='button'
                    disabled={isBusy}
                    onClick={() => onDrop(item)}
                  >
                    {t('schedules:pending.drop')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
