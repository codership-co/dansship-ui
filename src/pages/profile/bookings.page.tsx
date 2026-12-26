import { Button } from 'polpo/components';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import { Section, SectionHeading } from '@components/containers';
import { ConfirmDialog } from '@components/modals';
import { ClassCsatFields, formatClassCsatHeadline } from '@components/modules/campaigns/class-csat-form';
import {
  BookingAttendeeFilter,
  HistoryListSkeleton,
  HistoryReservationCard,
  LentClassesSection,
  NextReservationHero,
  UpcomingListSkeleton,
  UpcomingReservationCard,
} from '@components/modules/my-bookings';
import { ProfileReminder } from '@components/modules/onboarding';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard, useAuth, useStudentSession } from '@contexts';
import { DansshipAPI, MyBooking, configuredParticipationRows, type RentalRequest, type RentalSeries } from '@core/api';
import { PageURLS } from '@core/constants';
import {
  classFeedbackErrorKey,
  classFeedbackKey,
  classReservation,
  isUpcomingRental,
  isUpcomingRentalSeries,
  rentalReservation,
  rentalSeriesReservation,
  sortReservationsAscending,
  sortReservationsDescending,
  eventReservation,
  formatPrice,
  participationReservation,
} from '@helpers';
import { RESUME_REVALIDATE, useMyBookings, useMyBookingsHistory, usePromise } from '@hooks';

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) {
    return '';
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function BookingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const familyEnabled = Boolean(user?.managedUsersEnabled) && !user?.isManaged;
  const { response: familyResponse } = usePromise(() => DansshipAPI.family.listMine(), familyEnabled);
  const [attendeeFilter, setAttendeeFilter] = useState('all');
  const minors = useMemo(
    () => (familyResponse?.data?.minors ?? []).filter(minor => minor.is_active !== false),
    [familyResponse?.data?.minors],
  );
  const {
    bookings: upcomingBookings,
    bookingsResponse: upcomingResponse,
    isLoadingBookings: isLoadingUpcomingClasses,
    bookingsError: upcomingError,
    reFetchBookings: reFetchUpcoming,
  } = useStudentSession();
  const { response: myFeedbackResponse, reFetch: reFetchFeedback } = usePromise(
    () => DansshipAPI.classFeedback.listMine(),
    true,
    [],
    RESUME_REVALIDATE,
  );
  const {
    items: historyItems,
    total: historyClassTotal,
    isLoading: isLoadingHistoryClasses,
    isLoadingMore,
    error: historyError,
    hasMore,
    loadNextPage,
    reFetch: reFetchHistory,
  } = useMyBookingsHistory(attendeeFilter === 'all' ? undefined : attendeeFilter);
  const { cancelClass, isCancelingClass } = useMyBookings();
  const { response: eventUpcomingResponse, isLoading: isLoadingEventUpcoming } = usePromise(
    () => DansshipAPI.eventos.listMyRegistrations({ scope: 'upcoming' }),
    true,
    [],
    RESUME_REVALIDATE,
  );
  const { response: eventHistoryResponse, isLoading: isLoadingEventHistory } = usePromise(
    () => DansshipAPI.eventos.listMyRegistrations({ scope: 'history' }),
    true,
    [],
    RESUME_REVALIDATE,
  );
  const { response: participationUpcomingResponse, reFetch: reFetchParticipation } = usePromise(
    () => DansshipAPI.participation.listMine('upcoming'),
    true,
    [],
    RESUME_REVALIDATE,
  );
  const { response: participationHistoryResponse } = usePromise(
    () => DansshipAPI.participation.listMine('history'),
    true,
    [],
    RESUME_REVALIDATE,
  );
  const { response: lentClassesResponse } = usePromise(
    () => DansshipAPI.bookings.getLentClasses(),
    true,
    [],
    RESUME_REVALIDATE,
  );
  const { response: rentalRequestsResponse, isLoading: isLoadingRentalRequests } = usePromise(
    () => DansshipAPI.studioRental.getMyRequests(),
    true,
    [],
    RESUME_REVALIDATE,
  );
  const { response: rentalSeriesResponse, isLoading: isLoadingRentalSeries } = usePromise(
    () => DansshipAPI.studioRental.getMySeries(),
    true,
    [],
    RESUME_REVALIDATE,
  );
  const { response: roomsResponse } = usePromise(() => DansshipAPI.studioRental.getRooms());
  const [bookingToCancel, setBookingToCancel] = useState<MyBooking | null>(null);
  const [bookingToRate, setBookingToRate] = useState<MyBooking | null>(null);
  const [isRefreshingBookings, setIsRefreshingBookings] = useState(false);
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const ratedClassKeys = useMemo(
    () =>
      new Set(
        (myFeedbackResponse?.data?.items ?? []).map(item => classFeedbackKey(item.user_id, item.scheduled_class_id)),
      ),
    [myFeedbackResponse?.data?.items],
  );
  // A guardian rates a managed minor's class on the minor's behalf (ADR-035 addendum 2026-11-25).
  const rateForOther = Boolean(bookingToRate && user?.id && bookingToRate.user_id !== String(user.id));

  const roomNameById = useMemo(() => {
    const dictionary: Record<string, string> = {};

    (roomsResponse?.data ?? []).forEach(room => {
      dictionary[room.id] = room.name;
    });

    return dictionary;
  }, [roomsResponse?.data]);

  const rentalRequests = useMemo(
    () => (rentalRequestsResponse?.data ?? []) as Array<RentalRequest>,
    [rentalRequestsResponse?.data],
  );
  const rentalSeries = useMemo(
    () => (rentalSeriesResponse?.data ?? []) as Array<RentalSeries>,
    [rentalSeriesResponse?.data],
  );

  const matchesAttendee = useCallback(
    (booking: MyBooking) => attendeeFilter === 'all' || booking.user_id === attendeeFilter,
    [attendeeFilter],
  );

  const guardianUpcomingExtras = useMemo(() => {
    const events =
      (eventUpcomingResponse?.data ?? []).length +
      configuredParticipationRows(participationUpcomingResponse?.data).length;
    const rentals = rentalRequests.filter(request => isUpcomingRental(request)).length;
    const series = rentalSeries.filter(item => isUpcomingRentalSeries(item)).length;

    return events + rentals + series;
  }, [eventUpcomingResponse?.data, participationUpcomingResponse?.data, rentalRequests, rentalSeries]);

  const attendeeOptions = useMemo(() => {
    if (!user || minors.length === 0) {
      return [];
    }

    const classCount = (userId: string) => upcomingBookings.filter(booking => booking.user_id === userId).length;
    const selfId = String(user.id);
    const selfCount = classCount(selfId) + guardianUpcomingExtras;
    const people = minors.map(minor => ({
      id: minor.user_id,
      label: minor.given_name?.trim() || minor.full_name,
      initials: initialsFromName([minor.given_name, minor.family_name].filter(Boolean).join(' ') || minor.full_name),
      count: classCount(minor.user_id),
    }));

    return [
      {
        id: 'all',
        label: t('family:allMembers'),
        initials: null,
        count: selfCount + people.reduce((sum, person) => sum + person.count, 0),
      },
      {
        id: selfId,
        label: t('family:myself'),
        initials: initialsFromName(user.fullName || user.name),
        count: selfCount,
      },
      ...people,
    ];
  }, [guardianUpcomingExtras, minors, t, upcomingBookings, user]);

  const upcomingItems = useMemo(() => {
    const classes = upcomingBookings.filter(matchesAttendee).map(classReservation);
    const events = [
      ...(eventUpcomingResponse?.data ?? []).map(eventReservation),
      ...configuredParticipationRows(participationUpcomingResponse?.data).map(participationReservation),
    ];
    const rentals = rentalRequests
      .filter(request => isUpcomingRental(request))
      .map(request => rentalReservation(request, roomNameById[request.slots[0]?.room_id] ?? ''));
    const series = rentalSeries
      .filter(item => isUpcomingRentalSeries(item))
      .map(item => rentalSeriesReservation(item, roomNameById[item.room_id] ?? ''));

    const others =
      attendeeFilter === 'all' || attendeeFilter === String(user?.id) ? [...events, ...rentals, ...series] : [];

    return sortReservationsAscending([...classes, ...others]);
  }, [
    upcomingBookings,
    eventUpcomingResponse?.data,
    participationUpcomingResponse?.data,
    rentalRequests,
    rentalSeries,
    roomNameById,
    attendeeFilter,
    user?.id,
    matchesAttendee,
  ]);

  const extraHistory = useMemo(() => {
    const events = [
      ...(eventHistoryResponse?.data ?? []).map(eventReservation),
      ...configuredParticipationRows(participationHistoryResponse?.data).map(participationReservation),
    ];
    const rentals = rentalRequests
      .filter(request => !isUpcomingRental(request))
      .map(request => rentalReservation(request, roomNameById[request.slots[0]?.room_id] ?? ''));
    const series = rentalSeries
      .filter(item => !isUpcomingRentalSeries(item))
      .map(item => rentalSeriesReservation(item, roomNameById[item.room_id] ?? ''));

    return [...events, ...rentals, ...series];
  }, [eventHistoryResponse?.data, participationHistoryResponse?.data, rentalRequests, rentalSeries, roomNameById]);

  const historyReservations = useMemo(
    () =>
      sortReservationsDescending([
        ...historyItems.filter(matchesAttendee).map(classReservation),
        ...(attendeeFilter === 'all' || attendeeFilter === String(user?.id) ? extraHistory : []),
      ]),
    [historyItems, extraHistory, attendeeFilter, user?.id, matchesAttendee],
  );

  const nextReservation = upcomingItems[0] ?? null;
  const furtherUpcoming = upcomingItems.slice(1);
  const historyLoaded = historyReservations.length;
  const includeGuardianHistory = attendeeFilter === 'all' || attendeeFilter === String(user?.id);
  const historyTotal = historyClassTotal + (includeGuardianHistory ? extraHistory.length : 0);

  useEffect(() => {
    if (!hasMore) {
      return;
    }

    const node = loadMoreRef.current;

    if (!node) {
      return;
    }

    const observer = new IntersectionObserver(
      entries => {
        if (entries[0]?.isIntersecting) {
          void loadNextPage();
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, [hasMore, loadNextPage, historyReservations.length]);

  const lateCancelRecoveryPrice =
    bookingToCancel?.would_restore_credit === false
      ? (bookingToCancel.recovery?.late_cancel_recovery_price ?? null)
      : null;

  const handleConfirmCancel = async () => {
    if (!bookingToCancel) return;

    const ok = await cancelClass(
      bookingToCancel.id,
      lateCancelRecoveryPrice !== null
        ? { onRecover: () => navigate(PageURLS.profile.recoverClasses, { viewTransition: true }) }
        : undefined,
    );

    if (!ok) return;

    setIsRefreshingBookings(true);
    try {
      await Promise.all([reFetchUpcoming(), reFetchHistory()]);
    } finally {
      setIsRefreshingBookings(false);
      setBookingToCancel(null);
    }
  };

  const isLoadingUpcoming =
    (isLoadingUpcomingClasses && !upcomingResponse) ||
    (isLoadingEventUpcoming && !eventUpcomingResponse) ||
    (isLoadingRentalRequests && !rentalRequestsResponse) ||
    (isLoadingRentalSeries && !rentalSeriesResponse);
  const isLoadingHistory =
    (isLoadingHistoryClasses && historyItems.length === 0) ||
    (isLoadingEventHistory && !eventHistoryResponse) ||
    (isLoadingRentalRequests && !rentalRequestsResponse) ||
    (isLoadingRentalSeries && !rentalSeriesResponse);
  const upcomingFailed =
    upcomingItems.length === 0 &&
    Boolean(upcomingError || upcomingResponse?.error) &&
    Boolean(eventUpcomingResponse && !eventUpcomingResponse.ok) &&
    Boolean(rentalRequestsResponse && !rentalRequestsResponse.ok);
  const historyFailed =
    historyReservations.length === 0 &&
    Boolean(historyError) &&
    Boolean(eventHistoryResponse && !eventHistoryResponse.ok) &&
    Boolean(rentalRequestsResponse && !rentalRequestsResponse.ok);

  const upcomingHeading =
    upcomingItems.length === 1
      ? t('bookings:nextClassSection')
      : upcomingItems.length > 1
        ? `${t('bookings:upcomingSection')} · ${upcomingItems.length}`
        : t('bookings:upcomingSection');

  return (
    <>
      <Section navbarPadding className='overflow-x-hidden pb-10'>
        <SectionHeading title={t('bookings:myBookingsTitle')} subtitle={t('bookings:myBookingsSubtitle')} />
        <div className='mb-6 empty:hidden'>
          <ProfileReminder />
        </div>
        {attendeeOptions.length > 0 ? (
          <BookingAttendeeFilter value={attendeeFilter} options={attendeeOptions} onChange={setAttendeeFilter} />
        ) : null}

        <section className='mb-8 flex flex-col gap-2.5'>
          <div className='flex items-center gap-2'>
            <span className='size-1.5 rounded-full bg-primary' />
            <h2 className='m-0 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase'>
              {isLoadingUpcoming || upcomingFailed ? t('bookings:upcomingSection') : upcomingHeading}
            </h2>
          </div>

          {isLoadingUpcoming && upcomingItems.length === 0 ? (
            <UpcomingListSkeleton />
          ) : upcomingFailed ? (
            <p className='text-alert-600'>{t('bookings:loadError')}</p>
          ) : upcomingItems.length === 0 ? (
            <p className='rounded-2xl border border-dashed border-primary/20 bg-white/60 px-6 py-10 text-center text-muted-foreground'>
              {t('bookings:emptyUpcoming')}
            </p>
          ) : (
            <div className='space-y-3'>
              {nextReservation ? (
                <NextReservationHero
                  item={nextReservation}
                  isCancelDisabled={isCancelingClass || isRefreshingBookings}
                  onCancelClass={setBookingToCancel}
                  onEventPaid={() => void reFetchParticipation()}
                />
              ) : null}
              {furtherUpcoming.map(item => (
                <UpcomingReservationCard
                  key={item.id}
                  item={item}
                  isCancelDisabled={isCancelingClass || isRefreshingBookings}
                  onCancelClass={setBookingToCancel}
                  onEventPaid={() => void reFetchParticipation()}
                />
              ))}
            </div>
          )}
        </section>

        <LentClassesSection items={lentClassesResponse?.data ?? []} />

        <section className='flex flex-col gap-2.5'>
          <div className='flex min-w-0 items-baseline justify-between gap-3'>
            <h2 className='m-0 min-w-0 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase'>
              {t('bookings:historySection')}
            </h2>
            {!isLoadingHistory && historyTotal > 0 ? (
              <p className='shrink-0 text-[11px] text-muted-foreground'>
                {t('bookings:historyCount', { loaded: historyLoaded, total: historyTotal })}
              </p>
            ) : null}
          </div>

          {isLoadingHistory && historyReservations.length === 0 ? (
            <HistoryListSkeleton />
          ) : historyFailed ? (
            <p className='text-alert-600'>{t('bookings:loadError')}</p>
          ) : historyReservations.length === 0 ? (
            <p className='rounded-2xl border border-dashed border-primary/20 bg-white/60 px-6 py-10 text-center text-muted-foreground'>
              {t('bookings:emptyHistory')}
            </p>
          ) : (
            <div className='space-y-3'>
              {historyReservations.map(item => (
                <HistoryReservationCard
                  key={item.id}
                  item={item}
                  alreadyRated={
                    item.kind === 'class'
                      ? ratedClassKeys.has(classFeedbackKey(item.booking.user_id, item.booking.scheduled_class.id))
                      : false
                  }
                  onRateClass={setBookingToRate}
                />
              ))}
              {hasMore ? (
                <div ref={loadMoreRef} className='flex justify-center py-6'>
                  {isLoadingMore ? (
                    <p className='text-sm text-muted-foreground'>{t('bookings:loadingMore')}</p>
                  ) : (
                    <Button color='primary' variant='text' type='button' onClick={() => void loadNextPage()}>
                      {t('bookings:loadMore')}
                    </Button>
                  )}
                </div>
              ) : null}
            </div>
          )}
        </section>
      </Section>

      <ConfirmDialog
        open={Boolean(bookingToCancel)}
        onOpenChange={open => {
          if (!open && !isCancelingClass && !isRefreshingBookings) {
            setBookingToCancel(null);
          }
        }}
        onConfirm={handleConfirmCancel}
        title={t('bookings:cancelBookingTitle')}
        description={
          bookingToCancel?.would_restore_credit === false ? (
            <>
              {t('bookings:cancelBookingConfirm')}{' '}
              <span className='font-bold'>{t('bookings:cancelBookingNotReimbursed')}</span>
              {lateCancelRecoveryPrice !== null ? (
                <>
                  {' '}
                  {t('bookings:recovery.lateCancelHint', {
                    price: formatPrice(Number(lateCancelRecoveryPrice), 'COP'),
                    count: bookingToCancel?.recovery?.recovery_window_days ?? 0,
                  })}
                </>
              ) : null}
              {bookingToCancel.late_cancel_points ? (
                <> {t('bookings:lateCancelPoints', { count: bookingToCancel.late_cancel_points })}</>
              ) : null}
            </>
          ) : bookingToCancel?.would_restore_credit === true ? (
            `${t('bookings:cancelBookingConfirm')} ${t(
              bookingToCancel.booking_origin === 'lent_plan'
                ? 'bookings:cancelBookingLentReturned'
                : 'bookings:cancelBookingReimbursed',
            )}`
          ) : (
            t('bookings:cancelBookingConfirm')
          )
        }
        confirmLabel={isCancelingClass || isRefreshingBookings ? t('bookings:cancelling') : t('bookings:cancelBooking')}
        cancelLabel={t('common:keep')}
        confirmVariant='destructive'
        isLoading={isCancelingClass || isRefreshingBookings}
      />

      <Dialog
        open={Boolean(bookingToRate)}
        onOpenChange={open => {
          if (!open && !isSubmittingRating) {
            setBookingToRate(null);
          }
        }}
      >
        <DialogContent
          className='max-w-lg gap-3'
          onOpenAutoFocus={event => {
            event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {bookingToRate
                ? t(
                    rateForOther && bookingToRate.attendee_name
                      ? 'bookings:rateClassTitleFor'
                      : 'bookings:rateClassTitle',
                    {
                      headline: formatClassCsatHeadline(
                        bookingToRate.scheduled_class.class_definition?.name ?? t('bookings:classFallback'),
                        bookingToRate.scheduled_class.start_time,
                      ),
                      name: bookingToRate.attendee_name,
                    },
                  )
                : null}
            </DialogTitle>
          </DialogHeader>
          {bookingToRate ? (
            <ClassCsatFields
              instructorName={bookingToRate.scheduled_class.instructor?.public_name}
              attendeeName={rateForOther ? bookingToRate.attendee_name : null}
              isSubmitting={isSubmittingRating}
              submitLabel={t('bookings:submitRating')}
              onSubmit={async values => {
                setIsSubmittingRating(true);
                try {
                  const result = await DansshipAPI.classFeedback.create({
                    scheduled_class_id: bookingToRate.scheduled_class.id,
                    class_rating: values.class_rating,
                    instructor_rating: values.instructor_rating,
                    comment: values.comment,
                    ...(rateForOther ? { attendee_user_id: bookingToRate.user_id } : {}),
                  });

                  if (!result.ok) {
                    toast.error(t(classFeedbackErrorKey(result.error)));

                    return;
                  }

                  toast.success(t('bookings:rateSuccess'));
                  setBookingToRate(null);
                  await Promise.all([reFetchUpcoming(), reFetchHistory(), reFetchFeedback()]);
                } finally {
                  setIsSubmittingRating(false);
                }
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

export const SecureBookingsPage = SecurityGuard(BookingsPage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled, FEATURE_FLAG.isMyAccountBookingsPageEnabled],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
