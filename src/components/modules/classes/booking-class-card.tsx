import { Button } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useTranslation } from 'react-i18next';
import { LuClock, LuMapPin } from 'react-icons/lu';

import { ProfilePicture } from '@components/ui/profile-picture';
import { useAuth } from '@contexts';
import { PublishedClass } from '@core/api';
import { DEFAULT_ROOM_IMAGE } from '@core/constants';
import { formatColombiaTimeRange, isOwnInstructedClass, isPastBookingDeadline, sizedImage } from '@helpers';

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
        '@container relative select-none rounded-2xl gap-3 px-3 pt-20 pb-3.5 sm:p-5 sm:pt-36 lg:pt-28 transition-all cursor-pointer',
        'hover:scale-102 hover:shadow-[0_40px_30px_-30px_#00000055]',
        'group relative grid content-end',
        isUnavailable && !showSeatAlert && 'grayscale opacity-60',
      )}
    >
      <section
        className={cn('absolute -z-10 top-0 left-0 size-full rounded-2xl', mutedPartClassName)}
        style={{
          background: `url('${sizedImage(bookingClass.room?.image_url, bookingClass.room?.image_sizes, 'medium') || DEFAULT_ROOM_IMAGE}') center center / cover`,
        }}
      />

      <p
        className={cn(
          'absolute block font-bold top-0 right-0 m-3 sm:m-4 py-1 px-4 bg-accent-200 text-primary rounded-2xl',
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
            'absolute block font-bold top-0 left-0 m-3 sm:m-4 py-1 px-4 bg-primary text-white rounded-2xl',
            mutedPartClassName,
          )}
        >
          {t('bookings:twoForOneBadge')}
        </p>
      ) : null}

      <section
        className={cn(
          'bg-white/50 backdrop-blur-md px-3 pt-3.5 pb-8 sm:px-7 sm:pb-9 grid gap-3 rounded-xl',
          // Wide cards: a centered panel with room for the button, so the photo shows on both sides.
          '@3xl:mx-auto @3xl:w-full @3xl:max-w-140 @3xl:px-8 @3xl:pt-5 @3xl:pb-20',
          mutedPartClassName,
        )}
      >
        <h3 className='m-0 text-primary text-center'>
          {bookingClass.class_definition?.name || t('bookings:classDefault')}
        </h3>
        <section className='grid grid-cols-[62px_minmax(0,1fr)] sm:grid-cols-[1fr_1.6fr] items-center gap-2.5 @3xl:grid-cols-[auto_auto] @3xl:justify-center @3xl:gap-10'>
          <section className='grid gap-1.5 justify-items-center text-center'>
            <ProfilePicture
              className='size-14 sm:size-20 border-primary border-2'
              image={sizedImage(bookingClass.instructor?.photo_url, bookingClass.instructor?.photo_sizes, 'small')}
              alt=''
              useAuthFallback={false}
            />
            <p className='m-0 max-w-full text-[13px] leading-tight font-bold break-words text-primary sm:text-base'>
              {bookingClass.instructor?.public_name || t('bookings:instructorTBA')}
            </p>
          </section>
          {/* The size follows the card so that the longest time range stays on one line. */}
          <section className='grid gap-3 text-[clamp(12.5px,4.1cqi,15px)] sm:text-base @3xl:text-[17px]'>
            <p className='m-0 flex items-center gap-1.5 text-[length:inherit] whitespace-nowrap'>
              <LuClock className='size-4 shrink-0 text-primary' aria-hidden />
              <span>
                <b>{t('bookings:card.time')}</b>{' '}
                {formatColombiaTimeRange(bookingClass.start_time, bookingClass.end_time)}
              </span>
            </p>
            <p className='m-0 flex items-center gap-1.5 text-[length:inherit]'>
              <LuMapPin className='size-4 shrink-0 text-primary' aria-hidden />
              <span className='min-w-0'>
                <b>{t('bookings:card.room')}</b> {bookingClass.room?.name || t('bookings:roomTBA')}
              </span>
            </p>
          </section>
        </section>
        {blockedByOwnOverlap && !showOwnBooking && !isOwnClass && (
          <p className='m-0 text-warning-600'>⚠ {t('bookings:timeOverlapWarning')}</p>
        )}
        {isOwnClass && !showOwnBooking && !isPast && !isCancelled && (
          <p className='m-0 text-warning-600'>⚠ {t('bookings:ownClassWarning')}</p>
        )}
      </section>

      <Button
        type='button'
        color='primary'
        variant={showSeatAlert && hasSeatAlert ? 'flat' : 'solid'}
        disabled={isBookButtonDisabled}
        className={cn(
          'absolute top-full left-1/2 min-h-11 w-max max-w-[calc(100%-24px)] -translate-x-1/2 -translate-y-1/2',
          '@3xl:top-auto @3xl:bottom-10 @3xl:translate-y-0',
          isBookButtonDisabled && 'pointer-events-none',
        )}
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
