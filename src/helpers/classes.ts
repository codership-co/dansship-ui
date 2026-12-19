import { parseISO } from 'date-fns';

import { isPastBookingDeadline } from './booking-eligibility';
import { addDaysToFormat, getMonday, toColombiaDateKey } from './date';

import { MyBooking, PublishedClass, ScheduledClass } from '@core/api';

export interface BookingDay<T extends ScheduledClass = ScheduledClass> {
  day: string;
  classes: Array<T>;
}

export interface ResolveActiveBookingDayOptions {
  /** Backend-provided Colombia day (YYYY-MM-DD) for the next bookable class. */
  focusDay?: string | null;
}

/**
 * Pick which day tab to open.
 * Keep a prior selection when still valid; otherwise prefer backend `focusDay`
 * (from upcoming-week), then today if it has classes, then the first day with classes.
 */
export const resolveActiveBookingDay = <T extends ScheduledClass>(
  days: Array<BookingDay<T>>,
  previousDay?: BookingDay<T>,
  options?: ResolveActiveBookingDayOptions,
): BookingDay<T> | undefined => {
  if (previousDay) {
    const sameDay = days.find(day => day.day === previousDay.day);

    if (sameDay) {
      return sameDay;
    }
  }

  if (options?.focusDay) {
    const focused = days.find(day => day.day === options.focusDay && day.classes.length > 0);

    if (focused) {
      return focused;
    }
  }

  const todayKey = toColombiaDateKey(new Date());
  const today = days.find(day => day.day === todayKey && day.classes.length > 0);

  if (today) {
    return today;
  }

  return days.find(day => day.classes.length > 0);
};

/** 0 = still bookable; 1 = past booking deadline or cancelled. */
const availabilityRank = (scheduledClass: ScheduledClass): number =>
  !scheduledClass.is_cancelled && !isPastBookingDeadline(scheduledClass.start_time) ? 0 : 1;

export const sortClassesByDay = <T extends ScheduledClass>(
  classes: Array<T>,
  weekMonday: string,
): Array<BookingDay<T>> => {
  const rangeDays = Object.fromEntries(
    Array.from({ length: 7 }, (_, offset) => [addDaysToFormat(weekMonday, offset), [] as Array<T>]),
  ) as Record<string, Array<T>>;

  for (const scheduledClass of classes) {
    const dayKey = toColombiaDateKey(scheduledClass.start_time);

    if (rangeDays[dayKey]) {
      rangeDays[dayKey].push(scheduledClass);
    }
  }

  return Object.entries(rangeDays).map(([day, dayClasses]) => ({
    day,
    classes: dayClasses.sort((first, second) => {
      const byAvailability = availabilityRank(first) - availabilityRank(second);

      if (byAvailability !== 0) {
        return byAvailability;
      }

      return new Date(first.start_time).getTime() - new Date(second.start_time).getTime();
    }),
  }));
};

export const hasOverlap = (cls: PublishedClass, myBookings: Array<MyBooking>) =>
  myBookings.some(booking => {
    if (!booking.scheduled_class || booking.scheduled_class.id === cls.id) return false;

    if (booking.status === 'cancelled') return false;

    const bookedStart = new Date(booking.scheduled_class.start_time).getTime();
    const bookedEnd = new Date(booking.scheduled_class.end_time).getTime();
    const classStart = new Date(cls.start_time).getTime();
    const classEnd = new Date(cls.end_time).getTime();

    return classStart < bookedEnd && bookedStart < classEnd;
  });

/** True when the authenticated user is the assigned instructor for this class. */
export const isOwnInstructedClass = (
  cls: Pick<ScheduledClass, 'instructor'>,
  userId: string | number | null | undefined,
): boolean => {
  if (userId === null || userId === undefined || !cls.instructor?.user_id) {
    return false;
  }

  return String(cls.instructor.user_id) === String(userId);
};

export interface ClassLink {
  classId: string;
  /** Monday of the week of the class. */
  week: string;
}

/** Search string of `/classes` that opens a class, as in the seat alert email (ADR-077). */
export function buildClassLinkSearch(
  scheduledClass: Pick<ScheduledClass, 'id' | 'start_time'>,
  attendeeUserId?: string | null,
) {
  const params = new URLSearchParams({
    class: scheduledClass.id,
    date: toColombiaDateKey(scheduledClass.start_time),
  });

  if (attendeeUserId) {
    params.set('for', attendeeUserId);
  }

  return `?${params.toString()}`;
}

/** Reads `?class=&date=`; null when the link names no class or its date is not valid. */
export function readClassLink(params: URLSearchParams): ClassLink | null {
  const classId = params.get('class');
  const date = params.get('date');

  if (!classId || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }

  const day = parseISO(date);

  return Number.isNaN(day.getTime()) ? null : { classId, week: getMonday(day) };
}
