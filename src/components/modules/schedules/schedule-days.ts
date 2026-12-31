import { addDays, format, parseISO } from 'date-fns';

import type { ScheduledClass, ScheduleDayMode, ScheduleSpecialDay, ScheduleTemplateClass } from '@core/api';

/**
 * A template has weekdays, not dates. It is drawn on this week (its Monday is a Monday) so the calendar and the
 * class form work the same way as with a real week; the dates are never shown.
 */
export const TEMPLATE_WEEK = '2001-01-01';

export function templateDate(weekday: number): string {
  return format(addDays(parseISO(TEMPLATE_WEEK), weekday - 1), 'yyyy-MM-dd');
}

export function templateWeekday(date: string): number {
  return parseISO(date).getDay() || 7;
}

export function templateClassToScheduled(item: ScheduleTemplateClass): ScheduledClass {
  const instant = (time: string) => new Date(`${templateDate(item.weekday)}T${time.slice(0, 5)}:00`).toISOString();

  return {
    ...item,
    schedule_week_id: '',
    start_time: instant(item.start_time),
    end_time: instant(item.end_time),
    enrolled_count: 0,
  };
}

const MODE_TONES: Record<ScheduleDayMode, string> = {
  holiday: 'bg-amber-100 text-amber-800',
  closed: 'bg-red-100 text-red-800',
  normal: 'bg-blue-100 text-blue-800',
};

export interface DayTag {
  labelKey: string;
  tone: string;
  /** The holiday, or the reason the admin wrote. */
  detail: string | null;
}

/** The mark of a day that does not follow the usual rule; null for any other. */
export function dayTag(day: ScheduleSpecialDay | undefined): DayTag | null {
  if (!day || (day.mode === 'normal' && day.default_mode === 'normal')) {
    return null;
  }

  return {
    labelKey: `schedules:dayTag.${day.mode === 'holiday' && day.holiday_name ? 'publicHoliday' : day.mode}`,
    tone: MODE_TONES[day.mode],
    detail: day.holiday_name ?? day.reason,
  };
}

export const TIME_OPTIONS = Array.from({ length: 24 * 4 }, (_, index) => {
  const hours = Math.floor(index / 4)
    .toString()
    .padStart(2, '0');

  return `${hours}:${((index % 4) * 15).toString().padStart(2, '0')}`;
});
