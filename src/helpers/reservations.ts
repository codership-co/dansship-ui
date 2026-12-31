import {
  configuredParticipationRows,
  type MyBooking,
  type MyEventRegistration,
  type MyParticipationRow,
  type RentalBooking,
  type RentalTimeRange,
} from '@core/api';

import type { Translate } from '@core/translate.types';

export type ReservationKind = 'class' | 'event' | 'rental' | 'participation';

export type ReservationItem =
  | { kind: 'class'; id: string; startsAt: string; booking: MyBooking }
  | { kind: 'event'; id: string; startsAt: string; registration: MyEventRegistration }
  | { kind: 'rental'; id: string; startsAt: string; rental: RentalBooking; date?: RentalTimeRange }
  | { kind: 'participation'; id: string; startsAt: string; participation: MyParticipationRow };

export function classReservation(booking: MyBooking): ReservationItem {
  return {
    kind: 'class',
    id: `class-${booking.id}`,
    startsAt: booking.scheduled_class.start_time,
    booking,
  };
}

export function eventReservation(registration: MyEventRegistration): ReservationItem {
  return {
    kind: 'event',
    id: `event-${registration.id}`,
    startsAt: registration.starts_at,
    registration,
  };
}

/** ADR-064: an artist registration or a ticket of a participant-type event. */
export function participationReservation(row: MyParticipationRow): ReservationItem {
  return {
    kind: 'participation',
    id: `participation-${row.kind}-${row.id}`,
    startsAt: row.starts_at,
    participation: row,
  };
}

/** A rental shows its next date; once they all went by, the first one. */
export function rentalReservation(rental: RentalBooking, now = Date.now()): ReservationItem {
  const dates = [...rental.dates].sort((left, right) => left.start_time.localeCompare(right.start_time));
  const date = dates.find(({ end_time }) => new Date(end_time).getTime() > now) ?? dates[0];

  return {
    kind: 'rental',
    id: `rental-${rental.id}`,
    startsAt: date?.start_time ?? rental.created_at,
    rental,
    date,
  };
}

export function reservationDisplayTitle(item: ReservationItem, t: Translate): string {
  if (item.kind === 'class') {
    return item.booking.scheduled_class.class_definition?.name ?? t('bookings:classFallback');
  }

  if (item.kind === 'event') {
    return t('bookings:eventNamedTitle', { name: item.registration.event_name });
  }

  if (item.kind === 'participation') {
    return item.participation.event_name;
  }

  return t('bookings:rentalNamedTitle', { name: item.rental.space.name });
}

export function sortReservationsAscending(items: Array<ReservationItem>): Array<ReservationItem> {
  return [...items].sort((left, right) => new Date(left.startsAt).getTime() - new Date(right.startsAt).getTime());
}

export function sortReservationsDescending(items: Array<ReservationItem>): Array<ReservationItem> {
  return [...items].sort((left, right) => new Date(right.startsAt).getTime() - new Date(left.startsAt).getTime());
}

const ACTIVE_RENTAL_STATUSES = new Set(['pending_payment', 'on_hold', 'confirmed']);

export function isUpcomingRental(rental: RentalBooking, now = Date.now()): boolean {
  return (
    ACTIVE_RENTAL_STATUSES.has(rental.status) && rental.dates.some(date => new Date(date.end_time).getTime() > now)
  );
}

interface UpcomingReservationSources {
  bookings: Array<MyBooking>;
  registrations?: Array<MyEventRegistration> | null;
  participations?: Array<MyParticipationRow> | null;
  rentals?: Array<RentalBooking> | null;
}

/** Everything ahead, soonest first: the order of «Mis reservas». */
export function upcomingReservations(
  { bookings, registrations, participations, rentals }: UpcomingReservationSources,
  now = Date.now(),
): Array<ReservationItem> {
  return sortReservationsAscending([
    ...bookings.map(classReservation),
    ...(registrations ?? []).map(eventReservation),
    ...configuredParticipationRows(participations).map(participationReservation),
    ...(rentals ?? []).filter(rental => isUpcomingRental(rental, now)).map(rental => rentalReservation(rental, now)),
  ]);
}

export function rentalStatusI18nKey(status: string) {
  switch (status) {
    case 'pending_payment':
      return 'pendingPayment';
    case 'on_hold':
      return 'onHold';
    case 'confirmed':
      return 'confirmed';
    case 'cancelled':
      return 'cancelled';
    default:
      return 'pendingPayment';
  }
}
