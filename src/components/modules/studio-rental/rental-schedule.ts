import { addDays, parseISO } from 'date-fns';

import { toCalendarDay, toColombiaDateKey } from '@helpers';

import type { RentalFreeDay, RentalTimeRange } from '@core/api';

const HOUR_MS = 60 * 60 * 1000;
const BOGOTA_OFFSET = '-05:00';

/** One schedule of a rental, in Bogotá hours. There is at most one per day. */
export interface RentalDate {
  day: string;
  start: number;
  end: number;
}

/** Free start hours of each loaded day, with the latest hour each one can end at. */
export type FreeTimes = Record<string, Record<number, number>>;

/** The instant of a Bogotá hour; 24 is the midnight that ends the day. */
export function hourToIso(day: string, hour: number): string {
  return new Date(new Date(`${day}T00:00:00${BOGOTA_OFFSET}`).getTime() + hour * HOUR_MS).toISOString();
}

export function toTimeRange(date: RentalDate): RentalTimeRange {
  return { start_time: hourToIso(date.day, date.start), end_time: hourToIso(date.day, date.end) };
}

export function addCalendarDays(day: string, amount: number): string {
  return toCalendarDay(addDays(parseISO(day), amount));
}

export function toFreeTimes(days: Array<RentalFreeDay>): FreeTimes {
  return Object.fromEntries(
    days.map(({ date, starts }) => {
      const midnight = new Date(`${date}T00:00:00${BOGOTA_OFFSET}`).getTime();
      const hourOf = (value: string) => (new Date(value).getTime() - midnight) / HOUR_MS;

      return [
        date,
        Object.fromEntries(
          starts.map(({ start_time, latest_end_time }) => [hourOf(start_time), hourOf(latest_end_time)]),
        ),
      ];
    }),
  );
}

export function isFree(free: FreeTimes, { day, start, end }: RentalDate): boolean {
  return (free[day]?.[start] ?? 0) >= end;
}

export function freeHours(free: FreeTimes, day: string): Array<number> {
  return Object.keys(free[day] ?? {})
    .map(Number)
    .sort((left, right) => left - right);
}

/** Dates already loaded that are taken at that time. */
export function takenDates(free: FreeTimes, dates: Array<RentalDate>): Array<RentalDate> {
  return dates.filter(date => date.day in free && !isFree(free, date));
}

export function setDate(dates: Array<RentalDate>, day: string, next: RentalDate | null): Array<RentalDate> {
  return [...dates.filter(date => date.day !== day), ...(next ? [next] : [])].sort((left, right) =>
    left.day.localeCompare(right.day),
  );
}

/**
 * What a day looks like after touching an hour: a new schedule starts there
 * with the charged minimum when it fits, an hour next to the schedule extends
 * it, and an hour inside it shortens it.
 */
export function pickHour(
  free: FreeTimes,
  current: RentalDate | undefined,
  day: string,
  hour: number,
  minHours: number,
): RentalDate | null {
  if (current && hour >= current.start && hour < current.end) {
    if (current.end - current.start === 1) return null;

    return hour === current.start ? { ...current, start: hour + 1 } : { ...current, end: hour };
  }

  if (current) {
    const extended = { day, start: Math.min(current.start, hour), end: Math.max(current.end, hour + 1) };

    if (isFree(free, extended)) return extended;
  }

  const minimum = { day, start: hour, end: hour + minHours };

  return isFree(free, minimum) ? minimum : { day, start: hour, end: hour + 1 };
}

/** The same schedule on the following weeks, `count` dates in total. Days already chosen are kept. */
export function repeatWeekly(dates: Array<RentalDate>, date: RentalDate, count: number): Array<RentalDate> {
  const chosen = new Set(dates.map(item => item.day));
  const added = Array.from({ length: count - 1 }, (_, index) => ({
    ...date,
    day: addCalendarDays(date.day, (index + 1) * 7),
  })).filter(item => !chosen.has(item.day));

  return added.reduce((all, item) => setDate(all, item.day, item), dates);
}

export function isWeekly(days: Array<string>): boolean {
  return days.length > 1 && days.every((day, index) => day === addCalendarDays(days[0], index * 7));
}

/** Bogotá day of each date of a saved rental. */
export function rentalDays(dates: Array<RentalTimeRange>): Array<string> {
  return dates.map(date => toColombiaDateKey(date.start_time));
}

/** The Bogotá day and hours of a saved schedule. */
export function toRentalDate({ start_time, end_time }: RentalTimeRange): RentalDate {
  const day = toColombiaDateKey(start_time);
  const midnight = new Date(`${day}T00:00:00${BOGOTA_OFFSET}`).getTime();
  const hourOf = (value: string) => (new Date(value).getTime() - midnight) / HOUR_MS;

  return { day, start: hourOf(start_time), end: hourOf(end_time) };
}
