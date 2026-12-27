import { format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';

import { rentalDays } from './rental-schedule';
import {
  datesSummary,
  formatDay,
  formatShortDay,
  payablePayment,
  RENTAL_STATE_CLASS,
  rentalNextStep,
  rentalState,
  spaceTitle,
} from './rental-view';

import { Badge } from '@components/ui';
import { formatColombiaTimeRange, formatPrice } from '@helpers';
import { useDateLocale } from '@hooks';

import type { RentalBooking } from '@core/api';

interface RentalCardProps {
  rental: RentalBooking;
  onPay: () => void;
  onOpen: () => void;
  onCancel: () => void;
}

export function RentalCard({ rental, onPay, onOpen, onCancel }: RentalCardProps) {
  const { t, i18n } = useTranslation();
  const locale = useDateLocale();
  const state = rentalState(rental);
  const title = spaceTitle(rental.space, t, i18n.language);
  const days = rentalDays(rental.dates);
  const firstDay = parseISO(days[0]);
  const times = rental.dates.map(date => formatColombiaTimeRange(date.start_time, date.end_time));
  const sameTime = times.every(time => time === times[0]);
  const note = rentalNextStep(rental, t, locale);

  return (
    <article className='grid grid-cols-[3.625rem_minmax(0,1fr)] gap-3.5 rounded-2xl border border-border bg-white p-4.5 sm:grid-cols-[3.625rem_minmax(0,1fr)_auto]'>
      <div className='flex h-fit flex-col items-center gap-0.5 rounded-xl bg-muted py-2 text-xs font-medium capitalize'>
        <span>{format(firstDay, 'EEE', { locale }).replace('.', '')}</span>
        <strong className='font-title text-xl leading-none text-primary'>{format(firstDay, 'd')}</strong>
        <span>{format(firstDay, 'MMM', { locale }).replace('.', '')}</span>
      </div>
      <div className='grid min-w-0 content-start gap-1'>
        <h3 className='m-0 font-main text-lg font-semibold'>{title}</h3>
        <p className='m-0 text-sm font-medium'>{datesSummary(rental.dates, t, locale)}</p>
        {days.length > 1 ? (
          <p className='m-0 text-sm text-muted-foreground'>
            {days
              .map((day, index) => `${formatShortDay(day, locale)}${sameTime ? '' : `, ${times[index]}`}`)
              .join(' · ')}
          </p>
        ) : null}
      </div>
      <div className='col-start-2 grid content-start gap-1.5 sm:col-start-3 sm:row-start-1 sm:justify-items-end'>
        <Badge className={RENTAL_STATE_CLASS[state]}>{t(`studioRental:state.${state}`)}</Badge>
        <span className='text-sm font-semibold'>{formatPrice(Number(rental.total_price), rental.currency)}</span>
      </div>
      {note ? <p className='col-span-full m-0 rounded-lg bg-muted px-3.5 py-3 text-sm font-medium'>{note}</p> : null}
      <div className='col-span-full flex flex-wrap gap-2'>
        {payablePayment(rental) ? (
          <Button type='button' color='primary' variant='solid' size='small' className='min-h-11' onClick={onPay}>
            {t(`studioRental:mine.${state === 'balance' ? 'payBalance' : 'pay'}`)}
          </Button>
        ) : null}
        <Button
          type='button'
          color='primary'
          variant='outlined'
          size='small'
          className='min-h-11'
          aria-label={t('studioRental:mine.detailNamed', { name: title, date: formatDay(days[0], locale) })}
          onClick={onOpen}
        >
          {t('studioRental:mine.detail')}
        </Button>
        {rental.can_cancel ? (
          <Button type='button' color='primary' variant='text' size='small' className='min-h-11' onClick={onCancel}>
            {t('studioRental:mine.cancel')}
          </Button>
        ) : null}
      </div>
    </article>
  );
}
