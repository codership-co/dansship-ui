import { formatWallTime, toColombiaDateKey } from './date';

import type { ClassFinderClass, ClassFinderGroup, ScheduledClass, UsualSlot } from '@core/api';

const TYPE_PARAM = 'tipo';
const CLASS_PARAM = 'clase';

/** What the person looks for: a type of class or one class, never both (ADR-080). */
export interface ClassFinderFilter {
  kind: 'type' | 'class';
  slug: string;
}

export interface ClassFinderSelection {
  kind: ClassFinderFilter['kind'];
  name: string;
  classes: Array<ClassFinderClass>;
}

/** A finder group with the label the person reads, also for classes without a type. */
export type LabeledFinderGroup = Omit<ClassFinderGroup, 'name'> & { name: string };

/** «Twerking Iniciación» → «twerking-iniciacion», for a link people can read. */
export const toFinderSlug = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Reads `?tipo=` or `?clase=`; a class wins because it is more specific. */
export function readClassFinderFilter(params: URLSearchParams): ClassFinderFilter | null {
  const classSlug = params.get(CLASS_PARAM);
  const typeSlug = params.get(TYPE_PARAM);

  if (classSlug) return { kind: 'class', slug: classSlug };

  return typeSlug ? { kind: 'type', slug: typeSlug } : null;
}

/** The same search string with another filter; null goes back to the whole calendar. */
export function withClassFinderFilter(params: URLSearchParams, filter: ClassFinderFilter | null): URLSearchParams {
  const next = new URLSearchParams(params);

  next.delete(TYPE_PARAM);
  next.delete(CLASS_PARAM);

  if (filter) {
    next.set(filter.kind === 'type' ? TYPE_PARAM : CLASS_PARAM, filter.slug);
  }

  return next;
}

/** Classes behind a filter; null when nothing in the finder has that name any more. */
export function resolveClassFinderSelection(
  groups: Array<LabeledFinderGroup>,
  filter: ClassFinderFilter | null,
): ClassFinderSelection | null {
  if (!filter) return null;

  if (filter.kind === 'type') {
    const group = groups.find(entry => toFinderSlug(entry.name) === filter.slug);

    return group ? { kind: 'type', name: group.name, classes: group.classes } : null;
  }

  const classes = groups.flatMap(group => group.classes).filter(entry => toFinderSlug(entry.name) === filter.slug);

  return classes.length > 0 ? { kind: 'class', name: classes[0].name, classes } : null;
}

/** Classes by Bogotá day, in the order they come. */
export function groupClassesByDate<T extends ScheduledClass>(
  classes: Array<T>,
): Array<{ day: string; classes: Array<T> }> {
  const days = new Map<string, Array<T>>();

  for (const scheduledClass of classes) {
    const day = toColombiaDateKey(scheduledClass.start_time);

    days.set(day, [...(days.get(day) ?? []), scheduledClass]);
  }

  return [...days].map(([day, dayClasses]) => ({ day, classes: dayClasses }));
}

/** Usual times of each weekday (1 is Monday), as the finder shows them. */
export function groupUsualSlotsByWeekday(slots: Array<UsualSlot>): Array<{ weekday: number; times: Array<string> }> {
  const weekdays = new Map<number, Array<string>>();

  for (const slot of slots) {
    weekdays.set(slot.weekday, [...(weekdays.get(slot.weekday) ?? []), formatWallTime(slot.start_time)]);
  }

  return [...weekdays].map(([weekday, times]) => ({ weekday, times }));
}
