import { format } from 'date-fns';
import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';

import { Badge, ProfilePicture } from '@components/ui';
import { canCancelBooking, cn, getBookingCountdown, resolvePlanDisplayName, sizedImage } from '@helpers';
import { useDateLocale } from '@hooks';

import type { MyBooking } from '@core/api';

interface UpcomingBookingCardProps {
  booking: MyBooking;
  isCancelDisabled?: boolean;
  onCancel: (booking: MyBooking) => void;
}

export function UpcomingBookingCard({ booking, isCancelDisabled, onCancel }: UpcomingBookingCardProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const cls = booking.scheduled_class;
  const start = new Date(cls.start_time);
  const className = cls.class_definition?.name ?? t('bookings:classFallback');
  const instructorName = cls.instructor?.public_name;
  const isLent = booking.booking_origin === 'lent_plan';
  // The plan of a lent class is someone else's (ADR-078).
  const planName = booking.plan_name && !isLent ? resolvePlanDisplayName(booking.plan_name, t) : null;
  const duration = cls.class_definition?.duration_minutes;
  const countdown = getBookingCountdown(cls.start_time);
  const showCancel = canCancelBooking(booking);

  const relativeLabel =
    countdown.kind === 'inProgress'
      ? t('bookings:countdown.inProgress')
      : countdown.kind === 'today'
        ? t('bookings:countdown.todayShort', { hours: countdown.hours })
        : countdown.kind === 'tomorrow'
          ? t('bookings:countdown.tomorrowShort')
          : countdown.kind === 'hours'
            ? t('bookings:countdown.inHours', { count: countdown.hours })
            : t('bookings:countdown.inDays', { count: countdown.days });

  return (
    <article className='flex min-w-0 items-start gap-[13px] rounded-[14px] border border-primary/20 bg-white px-[13px] py-3'>
      <div className='flex w-[52px] shrink-0 flex-col items-center gap-px rounded-[11px] bg-primary py-2 text-center text-primary-foreground'>
        <span className='text-[9.5px] font-semibold tracking-[0.08em] uppercase opacity-75'>
          {format(start, 'EEE', { locale })}
        </span>
        <span className='font-title text-[19px] leading-none font-bold'>{format(start, 'd')}</span>
        <span className='text-[9.5px] font-medium uppercase opacity-75'>{format(start, 'MMM', { locale })}</span>
      </div>

      <div className='min-w-0 flex-1'>
        <div className='flex min-w-0 items-baseline justify-between gap-2'>
          <h3 className='m-0 min-w-0 break-words font-title text-base leading-none font-semibold text-foreground'>
            {className}
            {booking.attendee_name ? <Badge className='ml-2'>{booking.attendee_name}</Badge> : null}
          </h3>
          <p className='shrink-0 text-right text-[11px] leading-none font-medium text-primary'>{relativeLabel}</p>
        </div>
        <p className='mt-1 text-[12.5px] leading-[1.4] text-muted-foreground'>
          {format(start, 'HH:mm')} – {format(new Date(cls.end_time), 'HH:mm')}
          {duration ? ` · ${t('bookings:durationMinutes', { count: duration })}` : ''}
          {' · '}
          {cls.room?.name ?? t('bookings:unknown')}
        </p>
        <div className='mt-2 flex min-w-0 flex-wrap items-center justify-between gap-2'>
          <div className={cn('flex min-w-0 items-center gap-2', isLent && 'flex-wrap')}>
            <ProfilePicture
              className='size-8'
              image={sizedImage(cls.instructor?.photo_url, cls.instructor?.photo_sizes, 'small')}
              alt={instructorName ?? t('bookings:instructorTBA')}
              useAuthFallback={false}
            />
            <p className='min-w-0 truncate text-sm font-medium text-foreground'>
              {instructorName ?? t('bookings:instructorTBA')}
            </p>
            {isLent ? <Badge variant='outlineNeutral'>{t('bookings:lent.badge')}</Badge> : null}
            {planName ? (
              <span className='max-w-full shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground'>
                {planName}
              </span>
            ) : null}
          </div>

          {showCancel ? (
            <Button
              color='primary'
              variant='outlined'
              size='small'
              type='button'
              disabled={isCancelDisabled}
              onClick={() => onCancel(booking)}
            >
              {t('bookings:cancelLink')}
            </Button>
          ) : (
            <p className='text-xs text-muted-foreground'>
              {planName ? t('bookings:notCancellableWithPlan', { plan: planName }) : t('bookings:notCancellable')}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
