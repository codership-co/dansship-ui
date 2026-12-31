import { format } from 'date-fns';

import type { AgendaEvent, AgendaEventType, ScheduledClass } from '@core/api';
import type { TFunction } from 'i18next';

export type GridEvent = ScheduledClass | AgendaEvent;

export type RosterTarget = { kind: 'class' | 'event'; id: string };

/** Room names by id, in the order in which simultaneous classes are shown. */
export type RoomNames = ReadonlyMap<string, string>;

const DAY_MINUTES = 24 * 60;

/** Three or more classes at the same time leave no room for the texts beside the buttons. */
const CROWDED_COLUMNS = 3;

const EVENT_TYPE_KEYS: Record<AgendaEventType, string> = {
  studio_class: 'studioClass',
  space_rental_external: 'externalRental',
  internal_reserved_use: 'internalReservedUse',
  blocked_space: 'blockedSpace',
  workshop: 'event',
};

export function isAgendaEvent(event: GridEvent): event is AgendaEvent {
  return 'event_type' in event;
}

export function gridEventId(event: GridEvent): string {
  return isAgendaEvent(event) ? `${event.source_id}-${event.start_time}` : event.id;
}

function minutesOfDay(iso: string): number {
  const date = new Date(iso);

  return date.getHours() * 60 + date.getMinutes();
}

/** Start and end in minutes of its day; an event until midnight ends at 1440. */
export function eventMinutes(event: GridEvent): { start: number; end: number } {
  const start = minutesOfDay(event.start_time);
  const end = minutesOfDay(event.end_time);

  return { start, end: end <= start ? DAY_MINUTES : end };
}

export interface PlacedEvent {
  event: GridEvent;
  start: number;
  end: number;
  /** Position among the events that overlap. */
  column: number;
  columnsCount: number;
}

export const isCrowded = (placed: Pick<PlacedEvent, 'columnsCount'>) => placed.columnsCount >= CROWDED_COLUMNS;

/** Puts the events of a day side by side when they overlap; at the same time, in the order of the rooms. */
export function placeDayEvents(events: Array<GridEvent>, roomNames?: RoomNames): Array<PlacedEvent> {
  const roomOrder = new Map([...(roomNames?.keys() ?? [])].map((id, index) => [id, index]));
  const order = (event: GridEvent) => roomOrder.get(event.room_id) ?? roomOrder.size;
  const sorted = events
    .map(event => ({ event, ...eventMinutes(event), column: 0, columnsCount: 1 }))
    .sort(
      (first, second) =>
        first.start - second.start || order(first.event) - order(second.event) || first.end - second.end,
    );
  let group: Array<PlacedEvent> = [];
  let columnEnds: Array<number> = [];

  const closeGroup = () => {
    group.forEach(item => {
      item.columnsCount = columnEnds.length;
    });
    group = [];
    columnEnds = [];
  };

  for (const item of sorted) {
    if (group.length > 0 && item.start >= Math.max(...columnEnds)) {
      closeGroup();
    }

    const free = columnEnds.findIndex(end => end <= item.start);
    item.column = free === -1 ? columnEnds.length : free;
    columnEnds[item.column] = item.end;
    group.push(item);
  }

  closeGroup();

  return sorted;
}

export function groupEventsByDay(events: Array<GridEvent>): Record<string, Array<GridEvent>> {
  const byDay: Record<string, Array<GridEvent>> = {};

  events.forEach(event => {
    (byDay[format(new Date(event.start_time), 'yyyy-MM-dd')] ??= []).push(event);
  });

  return byDay;
}

export interface GridEventDetails {
  id: string;
  name: string;
  /** As the calendar shows it: the email the admin recognizes. */
  instructor: string;
  /** The name the students see, for the narrow cards of the phone. */
  instructorName: string;
  room: string;
  isCancelled: boolean;
  /** Whose roster opens; null for a rental or a reserved room. */
  rosterTarget: RosterTarget | null;
}

export function describeGridEvent(event: GridEvent, t: TFunction, roomNames?: RoomNames): GridEventDetails {
  if (isAgendaEvent(event)) {
    const teacher = event.metadata?.teacher ?? '';

    return {
      id: gridEventId(event),
      name: event.metadata?.title || t(`schedules:agenda.types.${EVENT_TYPE_KEYS[event.event_type]}`),
      instructor: teacher,
      instructorName: teacher,
      room: roomNames?.get(event.room_id) || t('schedules:roomNotAvailable'),
      isCancelled: event.metadata?.is_cancelled === 'true',
      rosterTarget:
        event.event_type === 'workshop' ? { kind: 'event', id: event.metadata?.event_id || event.source_id } : null,
    };
  }

  return {
    id: event.id,
    name: event.class_definition?.name || t('schedules:unnamedClass'),
    instructor: event.instructor?.email || event.instructor?.public_name || t('schedules:instructorTBA'),
    instructorName: event.instructor?.public_name || event.instructor?.email || t('schedules:instructorShortTBA'),
    room: event.room?.name || roomNames?.get(event.room_id) || t('schedules:roomNotAvailable'),
    isCancelled: Boolean(event.is_cancelled),
    rosterTarget: { kind: 'class', id: event.id },
  };
}

/** Colors of an event that is not a regular class. */
export function gridEventTone(event: GridEvent): string | null {
  if (!isAgendaEvent(event)) {
    return null;
  }

  if (event.metadata?.kind === 'free') {
    return 'bg-emerald-100 border-emerald-300 hover:bg-emerald-200 hover:border-emerald-400 text-emerald-950';
  }

  if (event.metadata?.kind === 'occupied' || event.event_type === 'blocked_space') {
    return 'bg-red-100 border-red-300 hover:bg-red-200 hover:border-red-400 text-red-900';
  }

  switch (event.event_type) {
    case 'space_rental_external':
      return 'bg-blue-100 border-blue-300 hover:bg-blue-200 hover:border-blue-400 text-blue-900';
    case 'internal_reserved_use':
      return 'bg-purple-100 border-purple-300 hover:bg-purple-200 hover:border-purple-400 text-purple-900';
    case 'workshop':
      return 'bg-amber-100 border-amber-300 hover:bg-amber-200 hover:border-amber-400 text-amber-950';
    default:
      return null;
  }
}

export const CLASS_TONE = 'bg-secondary/40 border-secondary hover:bg-secondary/60 hover:border-primary/40 text-primary';

/** An hour of the timeline, or a long free stretch folded into one line. Hours of the day; `top` in pixels. */
export interface TimelineSegment {
  from: number;
  to: number;
  top: number;
  isGap: boolean;
}

export interface DayTimeline {
  segments: Array<TimelineSegment>;
  height: number;
  hourHeight: number;
  /** Vertical position of a minute of the day. */
  topOf: (minutes: number) => number;
}

const HOUR_HEIGHT = 64;
/** Room for name, time, room and instructor in a narrow column. */
const CROWDED_HOUR_HEIGHT = 100;
const GAP_HEIGHT = 56;
const GAP_MIN_HOURS = 3;
const EMPTY_DAY = { from: 8, to: 14 };

/** The hours of a day for the phone: one hour around the classes, with every gap of three hours or more folded. */
export function buildDayTimeline(placed: Array<PlacedEvent>): DayTimeline {
  const hourHeight = placed.some(isCrowded) ? CROWDED_HOUR_HEIGHT : HOUR_HEIGHT;
  const from = placed.length
    ? Math.max(0, Math.floor(Math.min(...placed.map(item => item.start)) / 60) - 1)
    : EMPTY_DAY.from;
  const to = placed.length ? Math.min(24, Math.ceil(Math.max(...placed.map(item => item.end)) / 60) + 1) : EMPTY_DAY.to;
  const isBusy = (hour: number) => placed.some(item => item.start < (hour + 1) * 60 && item.end > hour * 60);
  const segments: Array<TimelineSegment> = [];
  let height = 0;
  let hour = from;

  while (hour < to) {
    let freeUntil = hour;

    while (freeUntil < to && !isBusy(freeUntil)) {
      freeUntil += 1;
    }

    const isGap = placed.length > 0 && freeUntil - hour >= GAP_MIN_HOURS;
    const end = isGap ? freeUntil : hour + 1;

    segments.push({ from: hour, to: end, top: height, isGap });
    height += isGap ? GAP_HEIGHT : hourHeight;
    hour = end;
  }

  const topOf = (minutes: number) => {
    const at = minutes / 60;
    const segment = segments.find(item => at >= item.from && at < item.to);

    return segment ? segment.top + (at - segment.from) * hourHeight : height;
  };

  return { segments, height, hourHeight, topOf };
}
