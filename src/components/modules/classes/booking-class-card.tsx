import { format } from 'date-fns';
import { Button } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useTranslation } from 'react-i18next';

import { ProfilePicture } from '@components/ui/profile-picture';
import { useAuth } from '@contexts';
import { PublishedClass } from '@core/api';
import { DEFAULT_ROOM_IMAGE } from '@core/constants';
import { formatTimeDifference, isOwnInstructedClass, isPastBookingDeadline } from '@helpers';

interface BookingClassCardProps {
  bookingClass: PublishedClass;
  hasOverlap: (bookingClass: PublishedClass) => boolean;
  /** The attendee is chosen in the booking modal, so this card must not block the slot. */
  canBookForOthers?: boolean;
  /** The person, or someone in their care, has «Notificarme» on for this class. */
  hasSeatAlert?: boolean;
  onClick: () => void;
}

export function BookingClassCard({
  bookingClass,
  hasOverlap,
  canBookForOthers = false,
  hasSeatAlert = false,
  onClick,
}: BookingClassCardProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isCancelled = Boolean(bookingClass.is_cancelled);
  const isFull = bookingClass.enrolled_count >= bookingClass.capacity;
  // The badge still says «Lleno»: only this person's plan needs no student seat.
  const needsSeat = isFull && !bookingClass.user_can_book_when_full;
  const isPast = isPastBookingDeadline(bookingClass.start_time);
  const isOwnClass = isOwnInstructedClass(bookingClass, user?.id);
  const isBooked = bookingClass.user_booking_status === 'active';
  const showOwnBooking = isBooked && !canBookForOthers;
  const isUnavailable = isPast || isCancelled || (needsSeat && !showOwnBooking);
  const blockedByOwnOverlap = hasOverlap(bookingClass) && !canBookForOthers;
  const showSeatAlert =
    needsSeat &&
    Boolean(bookingClass.seat_alert_available) &&
    !isPast &&
    !isCancelled &&
    !showOwnBooking &&
    !isOwnClass;
  const isBookButtonDisabled =
    !showSeatAlert && (isPast || isCancelled || showOwnBooking || blockedByOwnOverlap || needsSeat || isOwnClass);
  // With «Notificarme» the class stays muted and only its button keeps the color.
  const mutedPartClassName = showSeatAlert && 'grayscale opacity-60';

  return (
    <section
      key={bookingClass.id}
      role='button'
      tabIndex={0}
      onClick={onClick}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick();
        }
      }}
      className={cn(
        'relative select-none rounded-2xl gap-3 px-4 py-4 pt-20 xs:pt-30 sm:pt-40 transition-all cursor-pointer',
        'hover:scale-102 hover:shadow-[0_40px_30px_-30px_#00000055]',
        'group relative grid content-end',
        isUnavailable && !showSeatAlert && 'grayscale opacity-60',
      )}
    >
      <section
        className={cn('absolute -z-10 top-0 left-0 size-full rounded-2xl', mutedPartClassName)}
        style={{
          background: `url('${bookingClass.room?.image_url || DEFAULT_ROOM_IMAGE}') center center / cover`,
        }}
      />

      <p
        className={cn(
          'absolute block font-bold top-0 right-0 m-4 py-1 px-4 bg-accent-200 text-primary rounded-2xl',
          isUnavailable && 'bg-gray-100 text-gray-400',
          mutedPartClassName,
        )}
      >
        {isCancelled
          ? t('bookings:classCancelledBadge')
          : isFull
            ? `${t('bookings:spotsFull')}`
            : `${bookingClass.enrolled_count} / ${bookingClass.capacity}`}
      </p>
      {bookingClass.two_for_one_eligible ? (
        <p
          className={cn(
            'absolute block font-bold top-0 left-0 m-4 py-1 px-4 bg-primary text-white rounded-2xl',
            mutedPartClassName,
          )}
        >
          {t('bookings:twoForOneBadge')}
        </p>
      ) : null}

      <section className={cn('bg-white/50 backdrop-blur-md py-4 px-8 grid gap-4 rounded-xl', mutedPartClassName)}>
        <h3 className='text-primary text-center sm:text-left'>
          {bookingClass.class_definition?.name || t('bookings:classDefault')}
        </h3>
        <section className='flex flex-col-reverse sm:flex-row gap-8 items-center justify-between pb-4'>
          <section className='grid grid-cols-[1fr_1fr] sm:grid-cols-none sm:grid-flow-col gap-8 items-center'>
            <section className='text-center'>
              <h4 className='m-0'>{format(new Date(bookingClass.start_time), 'H:mm a')}</h4>
              <label>{t('bookings:startTime')}</label>
            </section>
            <section className='text-center'>
              <h4 className='m-0'>{formatTimeDifference(bookingClass.end_time, bookingClass.start_time)}</h4>
              <label>{t('bookings:duration')}</label>
            </section>
            <section className='text-center'>
              <h4 className='m-0'>{bookingClass.room?.name || t('bookings:roomTBA')}</h4>
              <label>{t('bookings:room')}</label>
            </section>
          </section>
          <section className='grid gap-4 w-40 content-center justify-items-center text-center'>
            <ProfilePicture
              className='size-20 border-primary border-2'
              image={bookingClass.instructor?.photo_url || undefined}
              alt={bookingClass.instructor?.public_name || t('bookings:instructorTBA')}
              useAuthFallback={false}
            />
            <p className='font-bold m-0 text-primary'>
              {bookingClass.instructor?.public_name || t('bookings:instructorTBA')}
            </p>
          </section>
        </section>
        {blockedByOwnOverlap && !showOwnBooking && !isOwnClass && (
          <p className='text-warning-600'>⚠ {t('bookings:timeOverlapWarning')}</p>
        )}
        {isOwnClass && !showOwnBooking && !isPast && !isCancelled && (
          <p className='text-warning-600'>⚠ {t('bookings:ownClassWarning')}</p>
        )}
      </section>

      <Button
        type='button'
        color='primary'
        variant={showSeatAlert && hasSeatAlert ? 'flat' : 'solid'}
        disabled={isBookButtonDisabled}
        className={cn('absolute top-full right-8 -translate-y-1/2', isBookButtonDisabled && 'pointer-events-none')}
        tabIndex={-1}
      >
        {isPast
          ? t('bookings:bookingWindowClosed')
          : isCancelled
            ? t('bookings:classCancelledMessage')
            : showSeatAlert
              ? hasSeatAlert
                ? `${t('bookings:seatAlert.activeBadge')} ✓`
                : t('bookings:seatAlert.notify')
              : showOwnBooking
                ? `${t('bookings:booked')} ✓`
                : needsSeat
                  ? t('bookings:spotsFull')
                  : isOwnClass
                    ? t('bookings:ownClassBadge')
                    : t('bookings:bookClass')}
      </Button>
    </section>
  );
}
