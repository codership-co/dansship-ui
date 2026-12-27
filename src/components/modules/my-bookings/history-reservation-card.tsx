import { format } from 'date-fns';
import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { HistoryBookingCard } from './history-booking-card';
import { ParticipationReservationCard } from './participation-reservation-card';

import { Badge } from '@components/ui';
import { PageURLS } from '@core/constants';
import { cn, rentalStatusI18nKey, reservationDisplayTitle, type ReservationItem } from '@helpers';
import { useDateLocale } from '@hooks';

import type { MyBooking } from '@core/api';

interface HistoryReservationCardProps {
  item: ReservationItem;
  alreadyRated: boolean;
  onRateClass: (booking: MyBooking) => void;
}

function DateBlock({ start }: { start: Date }) {
  const locale = useDateLocale();

  return (
    <div className='flex w-[52px] shrink-0 flex-col items-center gap-0.5 rounded-[11px] bg-muted py-[9px] text-center'>
      <span className='text-[9.5px] font-semibold tracking-[0.08em] text-muted-foreground uppercase'>
        {format(start, 'EEE', { locale })}
      </span>
      <span className='font-title text-[19px] leading-none font-bold text-primary'>{format(start, 'd')}</span>
      <span className='text-[9.5px] font-medium text-muted-foreground uppercase'>
        {format(start, 'MMM', { locale })}
      </span>
    </div>
  );
}

export function HistoryReservationCard({ item, alreadyRated, onRateClass }: HistoryReservationCardProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  if (item.kind === 'class') {
    return <HistoryBookingCard booking={item.booking} alreadyRated={alreadyRated} onRate={onRateClass} />;
  }

  if (item.kind === 'participation') {
    return <ParticipationReservationCard row={item.participation} tone='history' />;
  }

  const start = new Date(item.startsAt);
  const title = reservationDisplayTitle(item, t);
  const schedule =
    item.kind === 'event'
      ? `${format(start, 'HH:mm')} – ${format(new Date(item.registration.ends_at), 'HH:mm')} · ${item.registration.room_name ?? t('bookings:unknown')}`
      : `${format(start, 'HH:mm')}${item.date ? ` – ${format(new Date(item.date.end_time), 'HH:mm')}` : ''} · ${item.rental.space.name}`;
  const status =
    item.kind === 'event'
      ? item.registration.source === 'combo' && item.registration.combo_name
        ? `${t(`bookings:eventStatus.${item.registration.status}`)} · ${item.registration.combo_name}`
        : t(`bookings:eventStatus.${item.registration.status}`)
      : t(`studioRental:status.${rentalStatusI18nKey(item.rental.status)}`);
  const intentId = item.kind === 'event' ? item.registration.payment_intent_id : null;

  return (
    <article className='flex min-w-0 items-start gap-[13px] rounded-[15px] border border-border bg-white p-[13px]'>
      <DateBlock start={start} />
      <div className='min-w-0 flex-1'>
        <div className='flex min-w-0 items-start justify-between gap-2'>
          <h3 className='m-0 min-w-0 break-words font-title text-base leading-[1.2] font-semibold text-foreground'>
            {title}
          </h3>
          <Badge variant='outline' className={cn('border-primary/40 text-primary bg-transparent')}>
            {status}
          </Badge>
        </div>
        <p className='mt-1 text-[12.5px] leading-[1.4] text-muted-foreground'>{schedule}</p>
        <div className='mt-3 flex min-w-0 flex-wrap items-center justify-end gap-2'>
          {item.kind === 'event' ? (
            <>
              <Button
                color='primary'
                variant='outlined'
                size='small'
                type='button'
                onClick={() => navigate(PageURLS.eventoLanding(item.registration.event_slug))}
              >
                {t('bookings:viewEvent')}
              </Button>
              {intentId && item.registration.status !== 'confirmed' ? (
                <Button
                  color='primary'
                  variant='outlined'
                  size='small'
                  type='button'
                  onClick={() => navigate(`${PageURLS.paymentsResult}?intentId=${intentId}`)}
                >
                  {t('bookings:viewPayment')}
                </Button>
              ) : null}
            </>
          ) : (
            <Button
              color='primary'
              variant='outlined'
              size='small'
              type='button'
              onClick={() => navigate(PageURLS.studioRentalDetail(item.rental.id))}
            >
              {t('bookings:viewRental')}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
