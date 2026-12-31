import { format, parseISO, addDays, isBefore, startOfDay } from 'date-fns';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuClipboardList } from 'react-icons/lu';

import { dayTag } from './schedule-days';
import {
  CLASS_TONE,
  describeGridEvent,
  eventMinutes,
  gridEventTone,
  groupEventsByDay,
  isAgendaEvent,
  isCrowded,
  placeDayEvents,
  type GridEvent,
  type PlacedEvent,
  type RoomNames,
  type RosterTarget,
} from './schedule-layout';

import { cn } from '@helpers';
import { useDateLocale } from '@hooks';

import type { ScheduledClass, ScheduleSpecialDay, ScheduleStatus } from '@core/api';

export type HourRangeSelection = {
  date: string;
  /** Inclusive start hour (0–23). */
  startHour: number;
  /** Exclusive end hour (0–23), e.g. 9→11 means 09:00–11:00. */
  endHour: number;
};

interface ScheduleGridProps {
  // The Monday string 'YYYY-MM-DD'
  weekDate: string;
  // For backwards compat, deprecated
  classes?: Array<ScheduledClass>;
  // The new preferred prop
  events?: Array<GridEvent>;
  onSlotClick?: (date: string, timeHour: number) => void;
  onClassClick?: (event: GridEvent) => void;
  /** Admin-only: past classes stay clickable (e.g. to cancel them retroactively). */
  allowPastClassClick?: boolean;
  onAddAtTime?: (date: string, time: string) => void;
  /** Admin-only: open the class or event roster without leaving the calendar. */
  onViewRoster?: (target: RosterTarget) => void;
  dayColumnMinWidth?: number;
  scheduleStatus?: ScheduleStatus;
  /** Emphasizes a specific scheduled class in the grid (e.g. next upcoming). */
  highlightedClassId?: string | null;
  /** Google Calendar-style drag to select consecutive free hours. */
  enableRangeSelect?: boolean;
  rangeSelection?: HourRangeSelection | null;
  onRangeSelect?: (selection: HourRangeSelection) => void;
  /** A template has weekdays but no dates, so nothing in it is past (ADR-092). */
  hideDates?: boolean;
  /** Holidays and marked dates of the week, shown under the day. */
  specialDays?: Array<ScheduleSpecialDay>;
  roomNames?: RoomNames;
}

// 6 AM to 9 PM
const HOURS = Array.from({ length: 16 }, (_, i) => i + 6);
const HOUR_HEIGHT_PX = 64;
const GRID_START_HOUR = 6;
const GRID_END_HOUR = 22;

/** Each simultaneous class needs this width so that its two buttons do not overlap. */
const CROWDED_COLUMN_WIDTH_PX = 88;
const MIN_EVENT_HEIGHT_PX = 28;

function eventBox({ start, end }: PlacedEvent) {
  return {
    top: (start / 60 - GRID_START_HOUR) * HOUR_HEIGHT_PX,
    height: Math.max(((end - start) / 60) * HOUR_HEIGHT_PX, MIN_EVENT_HEIGHT_PX),
  };
}

function hourOverlapsOccupied(dateString: string, hour: number, events: Array<GridEvent>): boolean {
  return events.some(event => {
    if (format(new Date(event.start_time), 'yyyy-MM-dd') !== dateString) {
      return false;
    }

    const { start, end } = eventMinutes(event);

    return start < (hour + 1) * 60 && end > hour * 60;
  });
}

function clampRangeToFreeHours(
  dateString: string,
  anchorHour: number,
  targetHour: number,
  events: Array<GridEvent>,
): HourRangeSelection | null {
  const low = Math.min(anchorHour, targetHour);
  const high = Math.max(anchorHour, targetHour);

  if (hourOverlapsOccupied(dateString, anchorHour, events)) {
    return null;
  }

  let start = anchorHour;
  let endExclusive = anchorHour + 1;

  if (targetHour >= anchorHour) {
    for (let hour = anchorHour + 1; hour <= high; hour += 1) {
      if (hour >= GRID_END_HOUR || hourOverlapsOccupied(dateString, hour, events)) {
        break;
      }

      endExclusive = hour + 1;
    }
  } else {
    for (let hour = anchorHour - 1; hour >= low; hour -= 1) {
      if (hour < GRID_START_HOUR || hourOverlapsOccupied(dateString, hour, events)) {
        break;
      }

      start = hour;
    }
  }

  return { date: dateString, startHour: start, endHour: endExclusive };
}

function hourFromClientY(columnEl: HTMLElement, clientY: number): number {
  const y = clientY - columnEl.getBoundingClientRect().top;
  const raw = GRID_START_HOUR + Math.floor(y / HOUR_HEIGHT_PX);

  return Math.min(GRID_END_HOUR - 1, Math.max(GRID_START_HOUR, raw));
}

function formatHourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

export function ScheduleGrid({
  weekDate,
  classes = [],
  events = [],
  onSlotClick,
  onClassClick,
  allowPastClassClick = false,
  onAddAtTime,
  onViewRoster,
  dayColumnMinWidth = 150,
  scheduleStatus,
  highlightedClassId,
  enableRangeSelect = false,
  rangeSelection = null,
  onRangeSelect,
  hideDates = false,
  specialDays,
  roomNames,
}: ScheduleGridProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const dragAnchorRef = useRef<{ date: string; hour: number } | null>(null);
  const draftSelectionRef = useRef<HourRangeSelection | null>(null);
  const allEventsRef = useRef<Array<GridEvent>>([]);
  const onRangeSelectRef = useRef(onRangeSelect);
  const [draftSelection, setDraftSelection] = useState<HourRangeSelection | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const days = useMemo(() => {
    const start = parseISO(weekDate);

    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(start, i);
      const isPast = !hideDates && isBefore(d, startOfDay(new Date()));

      return {
        date: d,
        dateString: format(d, 'yyyy-MM-dd'),
        dayName: format(d, 'EEEE', { locale }),
        shortDate: format(d, 'MMM d', { locale }),
        isPast,
      };
    });
  }, [weekDate, locale, hideDates]);

  const allEvents = useMemo(() => {
    /*
     * Schedule builder passes classes + rental overlay events separately; merge both.
     * Other surfaces pass only one of the two props.
     */
    if (events.length === 0) {
      return classes;
    }

    if (classes.length === 0) {
      return events;
    }

    return [...classes, ...events];
  }, [events, classes]);

  allEventsRef.current = allEvents;
  onRangeSelectRef.current = onRangeSelect;

  const setDraft = (next: HourRangeSelection | null) => {
    draftSelectionRef.current = next;
    setDraftSelection(next);
  };

  useEffect(() => {
    if (!enableRangeSelect) {
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      const anchor = dragAnchorRef.current;

      if (!anchor) {
        return;
      }

      const column = document.querySelector(`[data-range-day="${anchor.date}"]`);

      if (!(column instanceof HTMLElement)) {
        return;
      }

      event.preventDefault();
      const hour = hourFromClientY(column, event.clientY);
      const next = clampRangeToFreeHours(anchor.date, anchor.hour, hour, allEventsRef.current);

      if (next) {
        setDraft(next);
      }
    };

    const handlePointerUp = () => {
      if (!dragAnchorRef.current) {
        return;
      }

      dragAnchorRef.current = null;
      setIsDragging(false);
      const draft = draftSelectionRef.current;

      if (draft) {
        onRangeSelectRef.current?.(draft);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [enableRangeSelect]);

  const classesByDate = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(groupEventsByDay(allEvents)).map(([date, dayEvents]) => [
          date,
          placeDayEvents(dayEvents, roomNames),
        ]),
      ),
    [allEvents, roomNames],
  );
  const hasClassButtons = Boolean(onAddAtTime || onViewRoster);
  const dayMinWidth = (date: string) => {
    const crowded = hasClassButtons ? (classesByDate[date] ?? []).filter(isCrowded) : [];

    return Math.max(dayColumnMinWidth, ...crowded.map(item => item.columnsCount * CROWDED_COLUMN_WIDTH_PX));
  };
  const tagsByDate = useMemo(() => new Map(specialDays?.map(day => [day.date, dayTag(day)])), [specialDays]);
  const hasTags = [...tagsByDate.values()].some(Boolean);
  const headerHeight = hasTags ? 'h-18' : 'h-14';

  const activeSelection = draftSelection ?? rangeSelection;

  const beginRangeSelect = (dateString: string, hour: number) => {
    if (!enableRangeSelect) {
      return;
    }

    const next = clampRangeToFreeHours(dateString, hour, hour, allEvents);

    if (!next) {
      return;
    }

    dragAnchorRef.current = { date: dateString, hour };
    setIsDragging(true);
    setDraft(next);
  };

  return (
    <div className='flex bg-white rounded-xl shadow-xl border border-gray-200 overflow-auto'>
      <div className='w-16 shrink-0 border-r border-gray-200 bg-gray-50'>
        <div className={`${headerHeight} border-b border-gray-200`}></div>
        <div className='relative' style={{ height: `${HOURS.length * HOUR_HEIGHT_PX}px` }}>
          {HOURS.map(hour => (
            <div
              key={hour}
              className='absolute w-full text-right pr-2 text-xs text-gray-500 -translate-y-1/2'
              style={{ top: `${(hour - GRID_START_HOUR) * HOUR_HEIGHT_PX}px` }}
            >
              {hour}:00
            </div>
          ))}
        </div>
      </div>

      <div className='flex-1 flex overflow-x-auto'>
        {days.map((day, i) => {
          const tag = tagsByDate.get(day.dateString);

          return (
            <div
              key={day.dateString}
              className={`flex-1 ${i < 6 ? 'border-r border-gray-200' : ''}`}
              style={{ minWidth: `${dayMinWidth(day.dateString)}px` }}
            >
              <div
                className={`${headerHeight} border-b border-gray-200 flex flex-col items-center justify-center sticky top-0 z-10 ${
                  day.isPast ? 'bg-gray-100' : 'bg-gray-50'
                }`}
              >
                <span className={`text-sm font-semibold ${day.isPast ? 'text-gray-400' : 'text-primary'}`}>
                  {day.dayName}
                </span>
                {hideDates ? null : (
                  <span className={`text-xs ${day.isPast ? 'text-gray-400' : 'text-gray-500'}`}>{day.shortDate}</span>
                )}
                {tag ? (
                  <span
                    className={`mt-0.5 rounded-full px-1.5 text-[10px] font-semibold ${tag.tone}`}
                    title={tag.detail ?? undefined}
                  >
                    {t(tag.labelKey)}
                  </span>
                ) : null}
              </div>

              <div
                data-range-day={day.dateString}
                className={`relative w-full select-none ${enableRangeSelect ? 'touch-none' : ''} ${
                  isDragging && enableRangeSelect ? 'cursor-grabbing' : ''
                }`}
                style={{ height: `${HOURS.length * HOUR_HEIGHT_PX}px` }}
                onPointerDown={event => {
                  if (!enableRangeSelect || day.isPast) {
                    return;
                  }

                  const hour = hourFromClientY(event.currentTarget, event.clientY);

                  if (hourOverlapsOccupied(day.dateString, hour, allEvents)) {
                    return;
                  }

                  event.preventDefault();
                  beginRangeSelect(day.dateString, hour);
                }}
              >
                {HOURS.map((hour, idx) => {
                  const occupied = hourOverlapsOccupied(day.dateString, hour, allEvents);

                  return (
                    <div
                      key={hour}
                      className={`absolute w-full h-16 border-gray-100 ${idx < HOURS.length - 1 ? 'border-b' : ''} ${
                        day.isPast
                          ? 'bg-gray-50 cursor-default'
                          : occupied
                            ? 'cursor-not-allowed'
                            : `cursor-pointer hover:bg-accent/40 ${enableRangeSelect ? '' : 'transition-colors'}`
                      }`}
                      style={{ top: `${idx * HOUR_HEIGHT_PX}px` }}
                      onPointerDown={event => {
                        if (enableRangeSelect || day.isPast || occupied) {
                          return;
                        }

                        onSlotClick?.(day.dateString, hour);
                        event.stopPropagation();
                      }}
                    ></div>
                  );
                })}

                {activeSelection && activeSelection.date === day.dateString ? (
                  <div
                    className='pointer-events-none absolute inset-x-1 z-30 overflow-hidden rounded-md border-2 border-primary bg-primary/20 shadow-sm'
                    style={{
                      top: `${(activeSelection.startHour - GRID_START_HOUR) * HOUR_HEIGHT_PX}px`,
                      height: `${Math.max(activeSelection.endHour - activeSelection.startHour, 1) * HOUR_HEIGHT_PX}px`,
                    }}
                  >
                    <span className='absolute left-2 top-1 text-[11px] font-semibold text-primary'>
                      {formatHourLabel(activeSelection.startHour)} – {formatHourLabel(activeSelection.endHour)}
                    </span>
                  </div>
                ) : null}

                {(classesByDate[day.dateString] || []).map(placed => {
                  const { event: cls, column, columnsCount } = placed;
                  const { top, height } = eventBox(placed);
                  const columnWidthPercent = 100 / columnsCount;
                  const leftPercent = columnWidthPercent * column;
                  const isVeryShort = height < 46;
                  const isCompact = height < 72;
                  // Two buttons leave no room for the text beside them.
                  const isTight = hasClassButtons && columnsCount > 1;
                  const classStart = new Date(cls.start_time);
                  const classEnd = new Date(cls.end_time);
                  const classDate = format(classStart, 'yyyy-MM-dd');
                  const classTime = format(classStart, 'HH:mm');
                  const details = describeGridEvent(cls, t, roomNames);
                  const { id, name: className, instructor: classInstructor, room: classRoom, rosterTarget } = details;
                  const isWorkshop = isAgendaEvent(cls) && cls.event_type === 'workshop';
                  const isClassPast = scheduleStatus === 'published' && classStart <= new Date();
                  const isClassCancelled = details.isCancelled;
                  const isMuted = isClassPast || isClassCancelled;
                  const isClickable = isClassCancelled || !isClassPast || allowPastClassClick;
                  const isHighlighted = Boolean(highlightedClassId && id === highlightedClassId);
                  const showRosterIcon = Boolean(onViewRoster && rosterTarget);
                  const bgClass = isHighlighted
                    ? 'bg-primary/15 border-primary ring-2 ring-primary/40 hover:bg-primary/25 hover:border-primary text-primary'
                    : (gridEventTone(cls) ?? CLASS_TONE);

                  return (
                    <div
                      key={id}
                      onClick={() => {
                        if (isWorkshop) {
                          if (rosterTarget) {
                            onViewRoster?.(rosterTarget);
                          }

                          return;
                        }

                        if (isAgendaEvent(cls)) {
                          return;
                        }

                        if (isClickable) {
                          onClassClick?.(cls);
                        }
                      }}
                      className={`group absolute rounded shadow-sm p-1 z-20 flex flex-col ${
                        enableRangeSelect ? 'pointer-events-none' : ''
                      } ${
                        isMuted
                          ? `bg-gray-100 border border-gray-300 opacity-60 ${isClickable ? 'cursor-pointer' : 'cursor-default'}`
                          : `border cursor-pointer transition-colors ${bgClass}`
                      }`}
                      style={{
                        top: `${top}px`,
                        height: `${height}px`,
                        left: `calc(${leftPercent}% + 2px)`,
                        width: `calc(${columnWidthPercent}% - 4px)`,
                      }}
                      title={classInstructor ? `${className} · ${classInstructor}` : className}
                    >
                      {showRosterIcon && rosterTarget ? (
                        <button
                          type='button'
                          className='absolute left-1 top-1 z-30 flex h-5 w-5 pointer-events-auto items-center justify-center rounded bg-primary text-primary-foreground hover:bg-primary/90'
                          onClick={event => {
                            event.stopPropagation();
                            onViewRoster?.(rosterTarget);
                          }}
                          title={t('admin:users.details.viewRoster')}
                          aria-label={t('admin:users.details.viewRoster')}
                        >
                          <LuClipboardList className='h-3 w-3' aria-hidden />
                        </button>
                      ) : null}
                      {onAddAtTime && !isMuted && (
                        <button
                          type='button'
                          className='absolute right-1 top-1 z-30 h-5 w-5 rounded bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90'
                          onClick={event => {
                            event.stopPropagation();
                            onAddAtTime(classDate, classTime);
                          }}
                          title={t('schedules:addAnotherAtTime')}
                        >
                          +
                        </button>
                      )}
                      <div
                        className={`overflow-hidden flex flex-col ${isTight ? 'pt-5' : cn(showRosterIcon && 'pl-6', onAddAtTime && !isMuted && 'pr-6')}`}
                      >
                        <span className='text-xs font-semibold truncate leading-tight'>{className}</span>
                        {isClassCancelled && (
                          <span className='text-[10px] font-semibold uppercase text-gray-500 truncate leading-tight'>
                            {t('schedules:classCancelledBadge')}
                          </span>
                        )}
                        {!isVeryShort && (
                          <span className='text-[10px] opacity-80 truncate leading-tight'>
                            {format(classStart, 'HH:mm')} - {format(classEnd, 'HH:mm')}
                          </span>
                        )}
                        {!isCompact && classInstructor && (
                          <span className='text-[10px] opacity-70 truncate mt-auto leading-tight'>
                            {classInstructor}
                          </span>
                        )}
                      </div>

                      <div className='pointer-events-none absolute left-1/2 top-0 z-40 hidden w-52 -translate-x-1/2 -translate-y-[110%] rounded-md border border-secondary bg-white p-2 text-xs shadow-lg group-hover:block !text-gray-700'>
                        <p className='font-semibold text-gray-900 truncate'>{className}</p>
                        <p className='mt-1 opacity-80'>
                          {format(classStart, 'HH:mm')} - {format(classEnd, 'HH:mm')}
                        </p>
                        {classInstructor && (
                          <p className='mt-1 truncate'>
                            {t('schedules:instructorLabel', { defaultValue: 'Instructor: ' })}
                            {classInstructor}
                          </p>
                        )}
                        <p className='truncate'>
                          {t('schedules:roomLabel', { defaultValue: 'Room: ' })}
                          {classRoom}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
