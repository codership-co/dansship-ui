import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';

import { Badge } from '@components/ui';
import { useDateLocale } from '@hooks';

import type { LentClass } from '@core/api';

function statusKey({ status, credit_restored: isReturned }: LentClass) {
  if (isReturned) {
    return 'bookings:lent.returned';
  }

  switch (status) {
    case 'active':
      return 'bookings:status.active';
    case 'attended':
      return 'bookings:status.attended';
    case 'no_show':
      return 'bookings:status.noShow';
    case 'cancelled':
      return 'bookings:status.cancelled';
  }
}

/** Classes of my plan that the academy used for someone else (ADR-078). Hidden when there are none. */
export function LentClassesSection({ items }: { items: Array<LentClass> }) {
  const { t } = useTranslation();
  const locale = useDateLocale();

  if (items.length === 0) {
    return null;
  }

  return (
    <section className='mb-8 flex flex-col gap-2.5'>
      <h2 className='m-0 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase'>
        {t('bookings:lent.section')}
      </h2>
      <ul className='m-0 grid list-none gap-2 p-0'>
        {items.map(item => (
          <li
            key={item.booking_id}
            className='flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-[15px] border border-border bg-white p-[13px]'
          >
            <div className='min-w-0'>
              <p className='m-0 text-sm font-medium break-words text-foreground'>
                {t(item.status === 'attended' ? 'bookings:lent.usedBy' : 'bookings:lent.for', {
                  name: item.borrower_name ?? t('bookings:lent.someone'),
                })}
              </p>
              <p className='m-0 text-[12.5px] text-muted-foreground'>
                {item.class_name ?? t('bookings:classFallback')}
                {' · '}
                {format(new Date(item.start_time), 'EEE d MMM, HH:mm', {
                  locale,
                })}
              </p>
            </div>
            <Badge variant='outlineNeutral'>{t(statusKey(item))}</Badge>
          </li>
        ))}
      </ul>
    </section>
  );
}
