import { format, type Locale, parseISO } from 'date-fns';

import { isWeekly, rentalDays } from './rental-schedule';

import {
  PaymentMethod,
  PaymentStatus,
  type RentalBookedSpace,
  type RentalBooking,
  type RentalBookingPayment,
  type RentalItemQuantity,
  type RentalTimeRange,
} from '@core/api';
import {
  colombiaDayStartUtc,
  colombiaToday,
  formatColombiaTime,
  formatColombiaTimeRange,
  formatPrice,
  toCalendarDay,
  toColombiaDateKey,
} from '@helpers';

import type { Translate } from '@core/translate.types';

/** What the person sees; `done` and the receipts in review only exist here. */
export type RentalState = 'pending' | 'review' | 'balance' | 'balanceReview' | 'confirmed' | 'done' | 'cancelled';

export const RENTAL_STATE_CLASS: Record<RentalState, string> = {
  pending: 'bg-warning-100 text-warning-800',
  review: 'bg-info-100 text-info-800',
  balance: 'bg-warning-100 text-warning-800',
  balanceReview: 'bg-info-100 text-info-800',
  confirmed: 'bg-active-100 text-active-800',
  done: 'bg-gray-100 text-foreground',
  cancelled: 'bg-alert-100 text-alert-800',
};

/** The API saves these reasons in English; anything else was written by an admin. */
const CANCELLATION_REASON_KEYS: Record<string, string> = {
  'Payment rejected': 'paymentRejected',
  'Payment expired': 'paymentExpired',
  'Payment cancelled': 'paymentCancelled',
  'Payment failed': 'paymentRejected',
  'Balance payment not received by due date': 'balanceExpired',
  'Availability conflict during confirmation': 'slotTaken',
  'Availability conflict during deposit confirmation': 'slotTaken',
};

/** The payment waiting for a receipt or for its approval. */
export function openPayment(rental: RentalBooking): RentalBookingPayment | undefined {
  return rental.payments.find(
    ({ status }) => status === PaymentStatus.PENDING || status === PaymentStatus.PENDING_MANUAL_REVIEW,
  );
}

export function rentalState(rental: RentalBooking, now = Date.now()): RentalState {
  const inReview = Boolean(openPayment(rental)?.has_proof);

  switch (rental.status) {
    case 'cancelled':
      return 'cancelled';
    case 'pending_payment':
      return inReview ? 'review' : 'pending';
    case 'on_hold':
      return inReview ? 'balanceReview' : 'balance';
    default:
      return rental.dates.every(date => new Date(date.end_time).getTime() <= now) ? 'done' : 'confirmed';
  }
}

export function isPastRental(rental: RentalBooking): boolean {
  return ['done', 'cancelled'].includes(rentalState(rental));
}

/** The payment the person can make now by QR, if any. */
export function payablePayment(rental: RentalBooking): RentalBookingPayment | undefined {
  const payment = openPayment(rental);

  return ['pending', 'balance'].includes(rentalState(rental)) && payment?.payment_method_type === PaymentMethod.TRANSFER
    ? payment
    : undefined;
}

export function sortByFirstDate(rentals: Array<RentalBooking>, latestFirst = false): Array<RentalBooking> {
  const first = (rental: RentalBooking) => rental.dates[0]?.start_time ?? rental.created_at;

  return [...rentals].sort(
    (left, right) => (new Date(first(left)).getTime() - new Date(first(right)).getTime()) * (latestFirst ? -1 : 1),
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** «miércoles 14 de octubre». */
export function formatDay(day: string, locale: Locale): string {
  // eslint-disable-next-line quotes
  const pattern = locale.code.startsWith('es') ? "EEEE d 'de' MMMM" : 'EEEE, MMMM d';

  return format(parseISO(day), pattern, { locale });
}

export function formatDayTitle(day: string, locale: Locale): string {
  return capitalize(formatDay(day, locale));
}

/** «mié 14 oct». */
export function formatShortDay(day: string, locale: Locale): string {
  return format(parseISO(day), 'EEE d MMM', { locale }).replaceAll('.', '');
}

/**
 * A deadline in Bogotá: «miércoles 14 de octubre, 3:00 p.m.». The midnight that
 * ends a day is told as the last minute of that day, not as the next one.
 */
export function formatDeadline(value: string, locale: Locale): string {
  const isMidnight = colombiaDayStartUtc(toColombiaDateKey(value)) === new Date(value).toISOString();
  const moment = isMidnight ? new Date(new Date(value).getTime() - 60_000) : new Date(value);

  return `${formatDay(toColombiaDateKey(moment), locale)}, ${formatColombiaTime(moment)}`;
}

function itemsLabel(items: Array<RentalItemQuantity>, t: Translate, language: string): string {
  return new Intl.ListFormat(language, { type: 'conjunction' }).format(
    items.map(item => t(`studioRental:itemCount.${item.resource_type}`, { count: item.quantity })),
  );
}

/** «Salón Aéreos · 1 pole y 1 lira». */
export function spaceTitle(space: Pick<RentalBookedSpace, 'name' | 'items'>, t: Translate, language: string): string {
  return space.items.length > 0 ? `${space.name} · ${itemsLabel(space.items, t, language)}` : space.name;
}

/** One line for all the dates: «Cada martes, 10:00 a.m. – 12:00 p.m. · 4 sesiones». */
export function datesSummary(dates: Array<RentalTimeRange>, t: Translate, locale: Locale): string {
  const [first] = dates;

  if (!first) return '';

  const time = formatColombiaTimeRange(first.start_time, first.end_time);
  const days = rentalDays(dates);

  if (dates.length === 1) return `${formatDayTitle(days[0], locale)}, ${time}`;

  const sameTime = dates.every(date => formatColombiaTimeRange(date.start_time, date.end_time) === time);

  if (sameTime && isWeekly(days)) {
    return t('studioRental:when.weekly', {
      weekday: format(parseISO(days[0]), 'EEEE', { locale }),
      time,
      count: dates.length,
    });
  }

  const count = t('studioRental:when.dates', { count: dates.length });

  return sameTime ? `${count}, ${time}` : count;
}

export function cancellationText(reason: string | null, t: Translate): string {
  const key = reason === null ? 'unknown' : CANCELLATION_REASON_KEYS[reason];

  return key ? t(`studioRental:cancelledBecause.${key}`) : (reason ?? '');
}

/**
 * Last day to pay the balance. Null once it went by: the API keeps the rental
 * payable when the deposit was approved late (ADR-091).
 */
export function balanceDeadline(rental: RentalBooking): string | null {
  const day = rental.balance_due_date;

  return day && day >= toCalendarDay(colombiaToday()) ? day : null;
}

/** What a payment covers: the transfer plus what the wallet put in. */
export function coveredAmount(payment: RentalBookingPayment): number {
  return Number(payment.amount) + Number(payment.wallet_amount_applied);
}

/** What the person has to do, or what happens next. Empty when there is nothing to say. */
export function rentalNextStep(rental: RentalBooking, t: Translate, locale: Locale): string {
  const state = rentalState(rental);
  const payment = openPayment(rental);

  switch (state) {
    case 'done':
      return '';
    case 'cancelled':
      return cancellationText(rental.cancellation_reason, t);
    case 'pending':
      return payment?.expires_at
        ? t('studioRental:next.pending', { date: formatDeadline(payment.expires_at, locale) })
        : t('studioRental:next.pendingNoDate');
    case 'balance': {
      const amount = formatPrice(Number(payment?.amount ?? rental.pending_amount), rental.currency);

      const deadline = balanceDeadline(rental);

      return deadline
        ? t('studioRental:next.balance', { amount, date: formatDay(deadline, locale) })
        : t('studioRental:next.balanceNoDate', { amount });
    }
    default:
      return t(`studioRental:next.${state}`);
  }
}

/** The payment that counts for a phase: an approved one, the open one or the last try. */
export function paymentOfPhase(
  rental: RentalBooking,
  phase: RentalBookingPayment['phase'],
): RentalBookingPayment | undefined {
  const payments = rental.payments.filter(payment => payment.phase === phase);
  const open = openPayment(rental);

  return (
    payments.find(payment => payment.status === PaymentStatus.APPROVED) ??
    payments.find(payment => payment.id === open?.id) ??
    payments.at(-1)
  );
}

export function paymentState({ status, has_proof }: RentalBookingPayment) {
  switch (status) {
    case PaymentStatus.APPROVED:
      return 'paid';
    case PaymentStatus.REJECTED:
      return 'rejected';
    case PaymentStatus.CANCELLED:
    case PaymentStatus.EXPIRED:
      return 'unpaid';
    default:
      return has_proof ? 'review' : 'pending';
  }
}
