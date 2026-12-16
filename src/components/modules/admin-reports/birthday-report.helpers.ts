import { format, parseISO, type Locale } from 'date-fns';

import type { BirthdayFilters, BirthdayReportItem, BirthdayTag } from '@core/api';

type BadgeVariant = 'outline' | 'outlineTertiary' | 'outlineNeutral';

/** Badge look for each tag, as in the Hub design: Comunidad stands out, roles are neutral outlines. */
export const BIRTHDAY_TAG_VARIANT: Record<BirthdayTag, BadgeVariant> = {
  instructor: 'outline',
  area_leader: 'outline',
  substitute: 'outlineNeutral',
  community: 'outlineTertiary',
  minor: 'outlineNeutral',
};

export const BIRTHDAY_MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

/** Filters the tab opens with: this week, Comunidad Dansship, Bogotá's current month ready for the month view. */
export function defaultBirthdayFilters(now = new Date()): Required<BirthdayFilters> {
  const month = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Bogota', month: 'numeric' }).format(now));

  return { period: 'week', group: 'community', month };
}

/** «mar 15 dic»: weekday, day and month of the celebration. Never the year. */
export function birthdayDayLabel(item: Pick<BirthdayReportItem, 'celebration_date'>, locale: Locale) {
  return format(parseISO(item.celebration_date), 'EEE d MMM', { locale });
}

/** Month name, capitalized, for the month selector. */
export function birthdayMonthLabel(month: number, locale: Locale) {
  const label = format(new Date(2026, month - 1, 1), 'LLLL', { locale });

  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** «14 dic – 20 dic»: the period the API resolved. */
export function birthdayPeriodLabel(start: string, end: string, locale: Locale) {
  return `${format(parseISO(start), 'd MMM', { locale })} – ${format(parseISO(end), 'd MMM', { locale })}`;
}

/**
 * Contact lines of a row. A minor's contact is the guardian's: the first line names the guardian
 * and the second carries their email and phone.
 */
export function birthdayContactLines(item: Pick<BirthdayReportItem, 'email' | 'phone' | 'guardian_name'>) {
  const channels = [item.email, item.phone].filter((value): value is string => Boolean(value));

  if (item.guardian_name) {
    return { guardian: item.guardian_name, primary: null, secondary: channels.join(' · ') || null };
  }

  return { guardian: null, primary: channels[0] ?? null, secondary: channels[1] ?? null };
}
