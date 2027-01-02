import { format, parseISO } from 'date-fns';
import { AsideModal, Button } from 'polpo/components';
import { cn, toCapitalize } from 'polpo/helpers';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { ClassSeatAlertPanel } from './class-seat-alert-panel';

import { Container } from '@components/containers';
import { EmailField } from '@components/form-fields';
import { ConfirmDialog } from '@components/modals';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@components/ui';
import { ProfilePicture } from '@components/ui/profile-picture';
import { useAuth, useStudentSession } from '@contexts';
import { ActiveSubscription, DANSSHIP_ERROR_CODE, DansshipAPI, MyBooking, PublishedClass } from '@core/api';
import { DEFAULT_ROOM_IMAGE, PageURLS } from '@core/constants';
import {
  buildClassLinkSearch,
  ClassBookingEligibility,
  eligibilityFromApi,
  formatFreezeLongDay,
  formatTimeDifference,
  getClassBookingEligibility,
  getMonday,
  hasPaidPlanCoveringClass,
  isOwnInstructedClass,
  isPastBookingDeadline,
  type ProfileGateResume,
  toColombiaDateKey,
  sizedImage,
} from '@helpers';
import { type ClassSeatAlerts, useDateLocale, useMyBookings, useProfileGate } from '@hooks';

type BookingConfirmAction = 'cancel';

const UPCOMING_PAGE_SIZE = 100;

/** Cases whose main action is about the plan («Ver mi plan», «Comprar un plan», «Ver planes»). */
const PLAN_ACTION_STATUSES = new Set<ClassBookingEligibility['status']>([
  'no_subscription',
  'expired',
  'expires_before',
  'no_classes',
  'frozen',
  'freeze_scheduled',
]);

async function loadUpcomingBookings(attendeeUserId: string) {
  const items: Array<MyBooking> = [];
  let offset = 0;
  let total = Number.POSITIVE_INFINITY;

  while (offset < total) {
    const result = await DansshipAPI.bookings.getMyBookings({
      scope: 'upcoming',
      attendee_user_id: attendeeUserId,
      limit: UPCOMING_PAGE_SIZE,
      offset,
    });

    if (!result.ok || !result.data) {
      return { ok: false as const, items };
    }

    items.push(...result.data.items);
    total = result.data.total;
    offset += result.data.items.length;

    if (result.data.items.length === 0) {
      break;
    }
  }

  return { ok: true as const, items };
}

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedClass: PublishedClass | null;
  subscriptions?: Array<ActiveSubscription>;
  isTrialEligible?: boolean;
  onBookingChange?: () => void | Promise<void>;
  attendeeUserId?: string | null;
  attendeeName?: string | null;
  attendeeOptions?: Array<{ id: string; label: string; name?: string }>;
  onAttendeeChange?: (attendeeUserId: string) => void;
  attendeePending?: boolean;
  /** «Notificarme» of full classes (ADR-077). */
  seatAlerts?: ClassSeatAlerts;
  /** The class changed since it was loaded, e.g. it filled up or a seat opened. */
  onClassOutdated?: () => void | Promise<void>;
}

export function BookingModal({
  isOpen,
  onClose,
  selectedClass,
  subscriptions = [],
  isTrialEligible = false,
  onBookingChange,
  attendeeUserId = null,
  attendeeName = null,
  attendeeOptions = [],
  onAttendeeChange,
  attendeePending = false,
  seatAlerts,
  onClassOutdated,
}: BookingModalProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const locale = useDateLocale();
  const { bookClass, cancelClass, isBookingClass, isCancelingClass } = useMyBookings();
  const { ensureProfile } = useProfileGate();
  const [confirmAction, setConfirmAction] = useState<BookingConfirmAction | null>(null);
  const [companionFieldError, setCompanionFieldError] = useState<string | null>(null);
  const [companionSource, setCompanionSource] = useState<'email' | 'family'>('email');
  const [familyCompanionId, setFamilyCompanionId] = useState<string | null>(null);
  const companionForm = useForm<{ companion_email: string }>({
    defaultValues: { companion_email: '' },
  });
  const {
    bookings: sessionBookings,
    subscriptions: sessionSubscriptions,
    isTrialEligible: sessionTrialEligible,
    isLoadingSubscriptions,
  } = useStudentSession();
  const myBookings = sessionBookings;
  const familyMode = attendeeOptions.length > 0;
  const bookingForOther = Boolean(attendeeUserId && user?.id && attendeeUserId !== String(user.id));
  const [payerSubscriptions, setPayerSubscriptions] = useState<Array<ActiveSubscription> | null>(null);
  const [payerTrialEligible, setPayerTrialEligible] = useState(false);
  const [payerFailed, setPayerFailed] = useState(false);
  const [attendeeBookings, setAttendeeBookings] = useState<Array<MyBooking> | null>(null);
  const [attendeeBookingsFailed, setAttendeeBookingsFailed] = useState(false);
  // The API's answer for this class and attendee (ADR-004 addendum 2026-12-18); null while loading.
  const [apiEligibility, setApiEligibility] = useState<ClassBookingEligibility | null>(null);
  const [apiEligibilityFailed, setApiEligibilityFailed] = useState(false);
  const selectedClassId = selectedClass?.id ?? null;

  useEffect(() => {
    setApiEligibility(null);
    setApiEligibilityFailed(false);

    if (!isOpen || !isAuthenticated || !selectedClassId || attendeePending) {
      return;
    }

    let cancelled = false;

    void DansshipAPI.bookings
      .getClassEligibility(selectedClassId, bookingForOther ? attendeeUserId : null)
      .then(result => {
        if (cancelled) return;

        if (!result.ok || !result.data) {
          setApiEligibilityFailed(true);

          return;
        }

        setApiEligibility(eligibilityFromApi(result.data));
      });

    return () => {
      cancelled = true;
    };
  }, [attendeePending, attendeeUserId, bookingForOther, isAuthenticated, isOpen, selectedClassId]);

  useEffect(() => {
    if (!isOpen || !bookingForOther || !attendeeUserId) {
      setPayerFailed(false);
      setPayerSubscriptions(null);

      return;
    }

    let cancelled = false;

    setPayerFailed(false);
    setPayerSubscriptions(null);

    void DansshipAPI.family.getBookingPayer(attendeeUserId).then(result => {
      if (cancelled) {
        return;
      }

      if (!result.ok || !result.data) {
        setPayerFailed(true);
        setPayerSubscriptions([]);

        return;
      }

      setPayerTrialEligible(result.data.trial_eligible);
      setPayerSubscriptions(
        result.data.subscriptions.map(item => ({
          id: item.id,
          plan_id: item.id,
          status: item.status === 'active' ? 'active' : 'expired',
          plan_name_snapshot: item.plan_name ?? '',
          class_count_snapshot: item.remaining_classes,
          price_snapshot: 0,
          expiration_policy_snapshot: '',
          remaining_classes: item.remaining_classes,
          bonus_classes_remaining: item.bonus_classes_remaining ?? 0,
          bonus_expires_at: item.bonus_expires_at,
          start_date: item.start_date ?? toColombiaDateKey(new Date()),
          expiration_date: item.expiration_date ?? item.start_date ?? toColombiaDateKey(new Date()),
          original_price: 0,
          final_price: 0,
        })),
      );
    });

    return () => {
      cancelled = true;
    };
  }, [attendeeUserId, bookingForOther, isOpen]);

  useEffect(() => {
    if (!isOpen || !bookingForOther || !attendeeUserId) {
      setAttendeeBookings(null);
      setAttendeeBookingsFailed(false);

      return;
    }

    let cancelled = false;

    setAttendeeBookingsFailed(false);
    setAttendeeBookings(null);

    void loadUpcomingBookings(attendeeUserId).then(result => {
      if (cancelled) {
        return;
      }

      if (!result.ok) {
        setAttendeeBookingsFailed(true);
        setAttendeeBookings([]);

        return;
      }

      setAttendeeBookings(result.items);
    });

    return () => {
      cancelled = true;
    };
  }, [attendeeUserId, bookingForOther, isOpen]);

  const sessionResolvedSubscriptions = isAuthenticated
    ? sessionSubscriptions.length > 0
      ? sessionSubscriptions
      : subscriptions
    : subscriptions;
  const resolvedSubscriptions =
    bookingForOther && payerSubscriptions ? payerSubscriptions : sessionResolvedSubscriptions;
  const resolvedTrialEligible = bookingForOther
    ? payerTrialEligible
    : isAuthenticated
      ? sessionTrialEligible
      : isTrialEligible;
  const localSubscriptionsReady = bookingForOther
    ? payerSubscriptions !== null
    : !isAuthenticated || !isLoadingSubscriptions || resolvedSubscriptions.length > 0;
  const subscriptionsReady =
    localSubscriptionsReady && (!isAuthenticated || apiEligibility !== null || apiEligibilityFailed);

  useEffect(() => {
    companionForm.reset({ companion_email: '' });
    setCompanionFieldError(null);
    setCompanionSource('email');
    setFamilyCompanionId(null);
  }, [selectedClass?.id, attendeeUserId, companionForm]);

  if (!selectedClass) return null;

  const isPast = isPastBookingDeadline(selectedClass.start_time);
  const isCancelled = Boolean(selectedClass.is_cancelled);
  const isFull = selectedClass.enrolled_count >= selectedClass.capacity;
  const isOwnClass = isOwnInstructedClass(selectedClass, user?.id);

  // Here we check if the user is already booked via the injected `user_booking_status` field.
  const attendeeBooking = bookingForOther
    ? attendeeBookings?.find(booking => booking.scheduled_class.id === selectedClass.id && booking.status === 'active')
    : undefined;
  const isBooked = bookingForOther ? Boolean(attendeeBooking) : selectedClass.user_booking_status === 'active';
  const activeBookingId = bookingForOther ? attendeeBooking?.id : selectedClass.user_booking_id;
  const activeBookingCancellable = bookingForOther
    ? attendeeBooking?.is_cancellable
    : selectedClass.user_booking_is_cancellable;
  const wouldRestoreCredit = bookingForOther
    ? attendeeBooking?.would_restore_credit
    : selectedClass.user_booking_would_restore_credit;
  const isLentBooking = !bookingForOther && selectedClass.user_booking_origin === 'lent_plan';
  const attendeeBookingsReady = !bookingForOther || attendeeBookings !== null;
  const familyDetailsFailed = bookingForOther && (payerFailed || attendeeBookingsFailed);

  const isLoading = isBookingClass || isCancelingClass;
  const selfBookings = myBookings.filter(booking => !user?.id || booking.user_id === String(user.id));
  const overlapBookings = bookingForOther ? (attendeeBookings ?? []) : selfBookings;

  const hasTimeOverlap = overlapBookings.some(booking => {
    if (!booking.scheduled_class || booking.scheduled_class.id === selectedClass.id) return false;

    if (booking.status === 'cancelled') return false;

    const bookedStart = new Date(booking.scheduled_class.start_time).getTime();
    const bookedEnd = new Date(booking.scheduled_class.end_time).getTime();
    const classStart = new Date(selectedClass.start_time).getTime();
    const classEnd = new Date(selectedClass.end_time).getTime();

    return classStart < bookedEnd && bookedStart < classEnd;
  });

  const classResume: ProfileGateResume = {
    kind: 'class',
    classId: selectedClass.id,
    week: getMonday(parseISO(toColombiaDateKey(selectedClass.start_time))),
  };

  // Comes back to this class after signing in; nothing is booked on its own (ADR-004).
  const goToSignIn = () => {
    onClose();
    navigate(PageURLS.auth.login, {
      state: { from: { pathname: PageURLS.classes, search: buildClassLinkSearch(selectedClass) } },
      viewTransition: true,
    });
  };

  const handleBook = async () => {
    if (!isAuthenticated) {
      goToSignIn();

      return;
    }

    if (attendeePending) {
      return;
    }

    const isProfileReady = ensureProfile({
      reason: 'book',
      target: selectedClass.class_definition?.name || t('bookings:classDefault'),
      resume: classResume,
    });

    if (!isProfileReady) {
      return;
    }

    const fromFamily = showCompanionField && canPickFamilyCompanion && companionSource === 'family';
    const typedEmail = companionForm.getValues('companion_email').trim();

    // Never drop silently a companion the person already typed before switching to the family list.
    if (fromFamily && !familyCompanionId && typedEmail) {
      setCompanionFieldError(t('bookings:companionFamilyMissing'));

      return;
    }

    const companionEmail = showCompanionField && !fromFamily ? typedEmail : '';

    // A minor has no email, so only self-booking can collide with the requester's own address.
    if (
      !bookingForOther &&
      companionEmail &&
      user?.email &&
      companionEmail.toLowerCase() === user.email.trim().toLowerCase()
    ) {
      setCompanionFieldError(t('bookings:companionSelfReference'));

      return;
    }

    setCompanionFieldError(null);
    const result = await bookClass({
      scheduled_class_id: selectedClass.id,
      companion_email: companionEmail || undefined,
      companion_user_id: fromFamily ? (familyCompanionId ?? undefined) : undefined,
      attendee_user_id: attendeeUserId ?? undefined,
    });

    if (!result.ok) {
      if (result.errorCode === DANSSHIP_ERROR_CODE.TWO_FOR_ONE_COMPANION_NOT_FOUND) {
        setCompanionFieldError(t('bookings:companionNotFound'));
      } else if (result.errorCode === DANSSHIP_ERROR_CODE.TWO_FOR_ONE_SELF_REFERENCE) {
        setCompanionFieldError(t('bookings:companionSelfReference'));
      } else if (
        result.errorCode === DANSSHIP_ERROR_CODE.BOOKING_CLASS_FULL ||
        result.errorCode === DANSSHIP_ERROR_CODE.CLASS_FULL
      ) {
        // Someone else took the seat: show the class full, with its seat alert.
        await onClassOutdated?.();
      }

      return;
    }

    await onBookingChange?.();
    onClose();
  };

  const handleConfirmCancel = async () => {
    if (!activeBookingId) return;

    const ok = await cancelClass(activeBookingId);

    if (ok) {
      setConfirmAction(null);
      await onBookingChange?.();
      onClose();
    }
  };

  const seatAlertAttendeeId = attendeeUserId ?? (user?.id ? String(user.id) : null);
  const hasSeatAlert = Boolean(seatAlertAttendeeId && seatAlerts?.isActive(selectedClass.id, seatAlertAttendeeId));
  const seatAlertInTime = Boolean(selectedClass.seat_alert_available);
  const seatAlertAttendeeName = bookingForOther
    ? (attendeeOptions.find(option => option.id === attendeeUserId)?.name ?? attendeeName)
    : null;

  const handleActivateSeatAlert = async () => {
    if (!isAuthenticated) {
      goToSignIn();

      return;
    }

    if (!ensureProfile({ reason: 'action', resume: classResume })) {
      return;
    }

    const result = await seatAlerts?.activate(selectedClass.id, seatAlertAttendeeId);

    if (result?.isClassOutdated) {
      await onClassOutdated?.();
    }
  };

  const handleRemoveSeatAlert = async () => {
    if (!ensureProfile({ reason: 'action', resume: classResume })) {
      return;
    }

    await seatAlerts?.remove(selectedClass.id, seatAlertAttendeeId);
  };

  const handleBuyPlan = () => {
    onClose();
    navigate(PageURLS.profile.subscription);
  };

  const handleInstructorClick = () => {
    if (!selectedClass.instructor?.id) return;

    onClose();
    navigate(PageURLS.profile.user(selectedClass.instructor.id));
  };

  const paidEligibility = getClassBookingEligibility(resolvedSubscriptions, selectedClass.start_time, false);
  const localEligibility =
    familyMode && paidEligibility.status !== 'ok' && resolvedTrialEligible
      ? getClassBookingEligibility([], selectedClass.start_time, true)
      : familyMode
        ? paidEligibility
        : getClassBookingEligibility(resolvedSubscriptions, selectedClass.start_time, resolvedTrialEligible);
  // The API decides for a signed-in person; the local rule only covers visitors and a failed request.
  const eligibility = apiEligibility ?? localEligibility;
  // Full for students, unless the paying plan takes no seat (instructor benefit).
  const needsSeat = isFull && !(eligibility.status === 'ok' && eligibility.bookableWhenFull);
  const idleForPlan = subscriptionsReady && !isBooked && !isPast && !isCancelled && !hasTimeOverlap && !isOwnClass;
  const formatPlanDay = (value: string) => formatFreezeLongDay(value, locale);
  const planNotice: { tone: 'info' | 'warn'; text: string } | null = !idleForPlan
    ? null
    : eligibility.status === 'frozen'
      ? {
          tone: 'info',
          text: eligibility.returnAt
            ? t('bookings:planFrozen', { date: formatPlanDay(eligibility.returnAt) })
            : t('bookings:planFrozenNoDate'),
        }
      : eligibility.status === 'freeze_scheduled'
        ? { tone: 'info', text: t('bookings:planFreezeScheduled') }
        : eligibility.status === 'expires_before'
          ? { tone: 'warn', text: t('bookings:planExpiresBefore', { date: formatPlanDay(eligibility.expirationDate) }) }
          : eligibility.status === 'no_classes'
            ? { tone: 'warn', text: t('bookings:planNoClasses') }
            : eligibility.status === 'not_covered'
              ? { tone: 'warn', text: t('bookings:planNotCovered') }
              : null;
  // A visitor has no plan to judge yet: they are asked to sign in when they book.
  const showSubscriptionWarning =
    isAuthenticated &&
    subscriptionsReady &&
    eligibility.status === 'no_subscription' &&
    !isBooked &&
    !isPast &&
    !isCancelled &&
    !hasTimeOverlap &&
    !isOwnClass;
  const showNotStartedWarning =
    subscriptionsReady &&
    eligibility.status === 'not_started' &&
    !isBooked &&
    !isPast &&
    !isCancelled &&
    !hasTimeOverlap &&
    !isOwnClass;
  const showExpiredWarning =
    subscriptionsReady &&
    eligibility.status === 'expired' &&
    !isBooked &&
    !isPast &&
    !isCancelled &&
    !hasTimeOverlap &&
    !isOwnClass;
  const showTrialNote = Boolean(
    subscriptionsReady && eligibility.status === 'trial' && !isBooked && !isPast && !isCancelled && !isOwnClass,
  );
  const paidPlanCoversClass = apiEligibility
    ? apiEligibility.status === 'ok'
    : hasPaidPlanCoveringClass(resolvedSubscriptions, selectedClass.start_time);
  const showThursday2x1Note = Boolean(
    subscriptionsReady &&
    selectedClass.two_for_one_eligible &&
    paidPlanCoversClass &&
    !isBooked &&
    !isPast &&
    !isCancelled &&
    !isOwnClass,
  );
  const isSeatAlertReady =
    Boolean(seatAlerts) &&
    !attendeePending &&
    !familyDetailsFailed &&
    attendeeBookingsReady &&
    (subscriptionsReady || hasSeatAlert);
  // Needs a seat: while there is time to tell the person. Can book: only to remind that the alert is still on.
  const showSeatAlert =
    isSeatAlertReady &&
    !isBooked &&
    !isPast &&
    !isCancelled &&
    !isOwnClass &&
    (needsSeat ? seatAlertInTime : hasSeatAlert);
  const showCompanionField = Boolean(showThursday2x1Note && !isFull && !hasTimeOverlap);
  // Family companions: the guardian and their minors, never the attendee (ADR-055, 2026-11-27).
  const familyCompanionOptions = attendeeOptions.filter(option => option.id !== attendeeUserId);
  const canPickFamilyCompanion = familyMode && familyCompanionOptions.length > 0;
  const selectCompanionSource = (source: 'email' | 'family') => {
    setCompanionSource(source);
    setCompanionFieldError(null);
  };

  return (
    <>
      <AsideModal
        isOpen={isOpen}
        onClose={onClose}
        position='right'
        size='600px'
        contentClassName='p-0 h-full overflow-auto grid grid-rows-[auto_1fr]'
      >
        <img
          src={
            sizedImage(selectedClass.room?.image_url, selectedClass.room?.image_sizes, 'large') || DEFAULT_ROOM_IMAGE
          }
          alt='Room class'
          className='aspect-16/8 object-cover [@media(min-height:1000px)]:aspect-16/10'
        />
        <section className='grid gap-4 grid-rows-[1fr_auto] h-full overflow-auto'>
          <section className='grid gap-4 pt-4 px-8 content-start'>
            <h3 className='text-center text-primary'>
              {selectedClass.class_definition?.name || t('bookings:classDefault')}
            </h3>
            {selectedClass.class_definition?.description ? (
              <p className='m-0 text-center text-sm text-muted-foreground whitespace-pre-wrap'>
                {selectedClass.class_definition.description}
              </p>
            ) : null}

            <section
              role={selectedClass.instructor?.id ? 'button' : undefined}
              tabIndex={selectedClass.instructor?.id ? 0 : undefined}
              onClick={selectedClass.instructor?.id ? handleInstructorClick : undefined}
              onKeyDown={
                selectedClass.instructor?.id
                  ? event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        handleInstructorClick();
                      }
                    }
                  : undefined
              }
              className={cn(
                'bg-secondary/20 px-8 py-8 xs:py-4 rounded-xl grid grid-flow-row xs:grid-flow-col justify-center xs:justify-between gap-4 xs:gap-8 items-center',
                selectedClass.instructor?.id && 'cursor-pointer hover:bg-secondary/30 transition-colors',
              )}
            >
              <section className='grid justify-items-center'>
                <ProfilePicture
                  className='size-20 border-primary border-2'
                  image={sizedImage(
                    selectedClass.instructor?.photo_url,
                    selectedClass.instructor?.photo_sizes,
                    'small',
                  )}
                  alt={selectedClass.instructor?.public_name || t('bookings:instructorTBA')}
                  useAuthFallback={false}
                />
              </section>
              <section className='grid content-center text-center xs:text-right'>
                <p className='m-0 font-bold'>{selectedClass.instructor?.public_name || t('bookings:instructorTBA')}</p>
                <label className='m-0 whitespace-nowrap'>{t('bookings:instructor')}</label>
              </section>
            </section>

            <Container className='bg-secondary/20 py-4 grid grid-flow-col justify-between gap-8 items-center shadow-none'>
              <section className='grid'>
                <p className='m-0 font-bold'>
                  {toCapitalize(format(parseISO(selectedClass.start_time), 'EEEE', { locale }))}
                </p>
                <label className='m-0 whitespace-nowrap'>
                  {format(parseISO(selectedClass.start_time), 'MMMM d', { locale })}
                </label>
              </section>
              <section className='grid content-center text-right'>
                <p className='m-0 font-bold'>
                  {formatTimeDifference(selectedClass.end_time, selectedClass.start_time)}
                </p>
                <label className='m-0 whitespace-nowrap'>{t('bookings:duration')}</label>
              </section>
            </Container>

            <Container className='bg-secondary/20 py-4 grid grid-flow-col justify-between gap-8 items-center shadow-none'>
              <section className='grid'>
                <p className='m-0 font-bold'>{format(parseISO(selectedClass.start_time), 'h:mm a', { locale })}</p>
                <label className='m-0 whitespace-nowrap'>{t('bookings:startTime')}</label>
              </section>
              <section className='grid content-center text-right'>
                <p className='m-0 font-bold'>{format(parseISO(selectedClass.end_time), 'h:mm a', { locale })}</p>
                <label className='m-0 whitespace-nowrap'>{t('bookings:endTime')}</label>
              </section>
            </Container>

            <Container className='bg-secondary/20 py-4 grid grid-flow-col justify-between gap-8 items-center shadow-none'>
              <section className='grid'>
                <p className='m-0 font-bold'>
                  {isFull
                    ? `${t('bookings:spotsFull')}`
                    : `${selectedClass.enrolled_count} / ${selectedClass.capacity}`}
                </p>
                <label className='m-0 whitespace-nowrap'>{t('bookings:capacity')}</label>
              </section>
              <section className='grid content-center text-right'>
                <p className='m-0 font-bold'>{selectedClass.room?.name || t('bookings:roomTBA')}</p>
                <label className='m-0 whitespace-nowrap'>{t('bookings:room')}</label>
              </section>
            </Container>
          </section>

          <section className='grid gap-4 px-8 pb-4'>
            {showSubscriptionWarning && (
              <label className='bg-alert-50 p-3 rounded text-alert-800 border border-alert-200'>
                {t('bookings:noSubscriptionWarning')}
              </label>
            )}

            {showNotStartedWarning && eligibility.status === 'not_started' && (
              <label className='bg-alert-50 p-3 rounded text-alert-800 border border-alert-200'>
                {t('bookings:subscriptionNotStartedWarning', {
                  date: format(parseISO(eligibility.startDate), 'd MMM yyyy', { locale }),
                })}
              </label>
            )}

            {planNotice ? (
              <label
                className={cn(
                  'p-3 rounded border',
                  planNotice.tone === 'info'
                    ? 'border-info/35 bg-info/5 text-foreground'
                    : 'bg-warning-50 text-warning-800 border-warning-200',
                )}
              >
                {planNotice.text}
              </label>
            ) : null}

            {showExpiredWarning && eligibility.status === 'expired' && (
              <label className='bg-alert-50 p-3 rounded text-alert-800 border border-alert-200'>
                {t('bookings:subscriptionExpiredWarning', {
                  date: format(parseISO(`${toColombiaDateKey(eligibility.expirationDate)}T12:00:00`), 'd MMM yyyy', {
                    locale,
                  }),
                })}
              </label>
            )}

            {showTrialNote && (
              <label className='bg-primary/5 p-3 rounded text-primary border border-primary/20'>
                {bookingForOther && attendeeName
                  ? t('bookings:trialClassNoteNamed', { name: attendeeName })
                  : t('bookings:trialClassNote')}
              </label>
            )}

            {hasTimeOverlap && !isBooked && !isOwnClass && (
              <label className='bg-warning-50 p-3 rounded text-warning-800 border border-warning-200'>
                {bookingForOther ? t('bookings:timeOverlapWarningOther') : t('bookings:timeOverlapWarning')}
              </label>
            )}

            {isOwnClass && !isBooked && !isPast && !isCancelled && (
              <label className='bg-warning-50 p-3 rounded text-warning-800 border border-warning-200'>
                {t('bookings:ownClassWarning')}
              </label>
            )}

            {familyMode && attendeeUserId ? (
              <label className='grid gap-1 text-sm'>
                {t('family:bookFor')}
                <Select value={attendeeUserId} onValueChange={value => onAttendeeChange?.(value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent
                    onMouseDown={event => event.stopPropagation()}
                    onPointerDown={event => event.stopPropagation()}
                  >
                    {attendeeOptions.map(option => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            ) : null}

            <section className='flex flex-col gap-2'>
              {showCompanionField ? (
                <>
                  <p className='m-0 rounded border border-primary/20 bg-primary/5 p-3 text-primary'>
                    {t('bookings:twoForOneNote')}
                  </p>
                  {canPickFamilyCompanion ? (
                    <div className='flex gap-2' role='group' aria-label={t('bookings:companionSource')}>
                      <Button
                        color='primary'
                        size='small'
                        variant={companionSource === 'email' ? 'solid' : 'outlined'}
                        type='button'
                        aria-pressed={companionSource === 'email'}
                        disabled={isLoading}
                        onClick={() => selectCompanionSource('email')}
                      >
                        {t('bookings:companionByEmail')}
                      </Button>
                      <Button
                        color='primary'
                        size='small'
                        variant={companionSource === 'family' ? 'solid' : 'outlined'}
                        type='button'
                        aria-pressed={companionSource === 'family'}
                        disabled={isLoading}
                        onClick={() => selectCompanionSource('family')}
                      >
                        {t('bookings:companionFromFamily')}
                      </Button>
                    </div>
                  ) : null}
                  {canPickFamilyCompanion && companionSource === 'family' ? (
                    <label className='grid gap-1 text-sm'>
                      {t('bookings:companionFamilyLabel')}
                      <Select
                        value={familyCompanionId ?? ''}
                        disabled={isLoading}
                        onValueChange={value => {
                          setFamilyCompanionId(value);
                          setCompanionFieldError(null);
                        }}
                      >
                        <SelectTrigger aria-label={t('bookings:companionFamilyLabel')}>
                          <SelectValue placeholder={t('bookings:companionFamilyPlaceholder')} />
                        </SelectTrigger>
                        <SelectContent
                          onMouseDown={event => event.stopPropagation()}
                          onPointerDown={event => event.stopPropagation()}
                        >
                          {familyCompanionOptions.map(option => (
                            <SelectItem key={option.id} value={option.id}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {companionFieldError ? (
                        <span className='text-sm text-alert-600' role='alert'>
                          {companionFieldError}
                        </span>
                      ) : null}
                    </label>
                  ) : (
                    <EmailField
                      control={companionForm.control}
                      name='companion_email'
                      label={t('bookings:companionEmail')}
                      helperText={t('bookings:companionEmailHelper')}
                      errorMessage={companionFieldError ?? undefined}
                      disabled={isLoading}
                    />
                  )}
                </>
              ) : null}
              {isCancelled ? (
                <label className='bg-gray-50 p-3 rounded text-gray-700 border border-gray-200 text-center'>
                  {t('bookings:classCancelledMessage')}
                </label>
              ) : isPast ? (
                <label className='bg-gray-50 p-3 rounded text-gray-700 border border-gray-200 text-center'>
                  {t('bookings:bookingWindowClosed')}
                </label>
              ) : attendeePending ? (
                <Button color='primary' isLoading>
                  {t('common:loading')}
                </Button>
              ) : familyDetailsFailed && !isBooked ? (
                <p className='m-0 rounded border border-gray-200 bg-gray-50 p-3 text-center text-gray-700'>
                  {t('family:bookingDetailsError')}
                </p>
              ) : !attendeeBookingsReady || (!isBooked && !subscriptionsReady) ? (
                <Button color='primary' isLoading>
                  {t('common:loading')}
                </Button>
              ) : isBooked ? (
                activeBookingCancellable === false ? (
                  <label className='bg-gray-50 p-3 rounded text-gray-700 border border-gray-200 text-center'>
                    {t('bookings:cancellationNotAllowed')}
                  </label>
                ) : (
                  <Button color='alert' onClick={() => setConfirmAction('cancel')} isLoading={isLoading}>
                    {isCancelingClass ? t('bookings:cancelling') : t('bookings:cancelBooking')}
                  </Button>
                )
              ) : isOwnClass ? (
                <label className='bg-gray-50 p-3 rounded text-gray-700 border border-gray-200 text-center'>
                  {t('bookings:ownClassBadge')}
                </label>
              ) : !isAuthenticated ? (
                !isFull ? (
                  <Button color='primary' onClick={handleBook}>
                    {t('bookings:bookClass')}
                  </Button>
                ) : showSeatAlert ? null : (
                  <label className='bg-gray-50 p-3 rounded text-gray-700 border border-gray-200 text-center'>
                    {t('bookings:spotsFull')}
                  </label>
                )
              ) : eligibility.status === 'frozen' || eligibility.status === 'freeze_scheduled' ? (
                <Button color='primary' onClick={handleBuyPlan}>
                  {t('bookings:viewMyPlan')}
                </Button>
              ) : eligibility.status === 'no_subscription' || eligibility.status === 'expired' ? (
                <Button color='primary' onClick={handleBuyPlan}>
                  {t('bookings:buyPlan')}
                </Button>
              ) : eligibility.status === 'expires_before' || eligibility.status === 'no_classes' ? (
                <Button color='primary' onClick={handleBuyPlan}>
                  {t('bookings:viewPlans')}
                </Button>
              ) : eligibility.status === 'not_started' ||
                eligibility.status === 'not_covered' ? null : hasTimeOverlap ? null : needsSeat &&
                showSeatAlert ? null : needsSeat ? (
                <label className='bg-gray-50 p-3 rounded text-gray-700 border border-gray-200 text-center'>
                  {t('bookings:spotsFull')}
                </label>
              ) : (
                <Button color='primary' onClick={handleBook} isLoading={isLoading}>
                  {isBookingClass ? t('bookings:booking') : t('bookings:bookClass')}
                </Button>
              )}

              {showSeatAlert ? (
                <ClassSeatAlertPanel
                  isActive={hasSeatAlert}
                  isFull={isFull}
                  attendeeName={seatAlertAttendeeName}
                  isSecondary={isAuthenticated && PLAN_ACTION_STATUSES.has(eligibility.status)}
                  isLoading={Boolean(seatAlerts?.isUpdating)}
                  onActivate={() => void handleActivateSeatAlert()}
                  onRemove={() => void handleRemoveSeatAlert()}
                />
              ) : null}

              <Button color='primary' variant='text' onClick={onClose} isLoading={isLoading}>
                {t('common:close')}
              </Button>
            </section>
          </section>
        </section>
      </AsideModal>

      <ConfirmDialog
        elevated
        open={confirmAction !== null}
        onOpenChange={open => {
          if (!open) {
            setConfirmAction(null);
          }
        }}
        onConfirm={() => {
          if (confirmAction === 'cancel') {
            void handleConfirmCancel();
          }
        }}
        title={t('bookings:cancelBookingTitle')}
        description={
          wouldRestoreCredit === false ? (
            <>
              {t('bookings:cancelBookingConfirm')}{' '}
              <span className='font-bold'>{t('bookings:cancelBookingNotReimbursed')}</span>
            </>
          ) : wouldRestoreCredit === true ? (
            `${t('bookings:cancelBookingConfirm')} ${t(
              isLentBooking ? 'bookings:cancelBookingLentReturned' : 'bookings:cancelBookingReimbursed',
            )}`
          ) : (
            t('bookings:cancelBookingConfirm')
          )
        }
        confirmLabel={isLoading ? t('bookings:cancelling') : t('bookings:cancelBooking')}
        cancelLabel={t('common:keep')}
        confirmVariant='destructive'
        isLoading={isLoading}
      />
    </>
  );
}
