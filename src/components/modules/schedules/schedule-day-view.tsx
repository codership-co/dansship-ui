import { addDays, format, isBefore, parseISO, startOfDay } from 'date-fns';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { dayTag } from './schedule-days';
import {
  buildDayTimeline,
  CLASS_TONE,
  describeGridEvent,
  gridEventTone,
  groupEventsByDay,
  isAgendaEvent,
  isCrowded,
  placeDayEvents,
  type GridEvent,
  type PlacedEvent,
  type RoomNames,
} from './schedule-layout';

import { cn } from '@helpers';
import { useDateLocale } from '@hooks';

import type { ScheduledClass, ScheduleSpecialDay, ScheduleStatus } from '@core/api';

interface ScheduleDayViewProps {
  /** The Monday (yyyy-MM-dd). */
  weekDate: string;
  classes: Array<ScheduledClass>;
  /** Rentals, reserved rooms and events of the week. */
  events?: Array<GridEvent>;
  /** yyyy-MM-dd. */
  selectedDay: string;
  onSelectDay: (day: string) => void;
  /** Absent when the week cannot change. */
  onAdd?: (date: string, hour: number) => void;
  onOpen: (event: GridEvent) => void;
  hideDates?: boolean;
  specialDays?: Array<ScheduleSpecialDay>;
  roomNames?: RoomNames;
  scheduleStatus?: ScheduleStatus;
}

const DEFAULT_START_HOUR = 9;
const hourLabel = (hour: number) => `${hour}:00`;

/** The week on a phone: the seven days on top and the chosen one hour by hour (ADR-092). */
export function ScheduleDayView({
  weekDate,
  classes,
  events = [],
  selectedDay,
  onSelectDay,
  onAdd,
  onOpen,
  hideDates = false,
  specialDays,
  roomNames,
  scheduleStatus,
}: ScheduleDayViewProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const now = new Date();
  const tagsByDate = new Map(specialDays?.map(day => [day.date, dayTag(day)]));
  const byDay = useMemo(() => groupEventsByDay([...classes, ...events]), [classes, events]);
  const placed = useMemo(() => placeDayEvents(byDay[selectedDay] ?? [], roomNames), [byDay, selectedDay, roomNames]);
  const timeline = buildDayTimeline(placed);
  const selectedDate = parseISO(selectedDay);
  const selectedTag = tagsByDate.get(selectedDay);
  const isPastDay = (date: Date) => !hideDates && isBefore(date, startOfDay(now));
  const canAddToDay = Boolean(onAdd) && !isPastDay(selectedDate);
  const canAddAt = (hour: number) =>
    canAddToDay &&
    (hideDates || new Date(`${selectedDay}T${String(hour).padStart(2, '0')}:00:00`) > now) &&
    !placed.some(item => item.start < (hour + 1) * 60 && item.end > hour * 60);
  const firstFreeHour = (from: number, to: number) => {
    for (let hour = from; hour < to; hour += 1) {
      if (canAddAt(hour)) return hour;
    }

    return null;
  };

  const renderEvent = (item: PlacedEvent) => {
    const { event, start, end, column, columnsCount } = item;
    const details = describeGridEvent(event, t, roomNames);
    const isTight = isCrowded(item);
    const isPast = scheduleStatus === 'published' && !isAgendaEvent(event) && new Date(event.start_time) <= now;
    const isMuted = isPast || details.isCancelled;
    const startLabel = format(new Date(event.start_time), 'HH:mm');
    const timeLabel = isTight ? startLabel : `${startLabel} - ${format(new Date(event.end_time), 'HH:mm')}`;
    const width = 100 / columnsCount;
    const line = isTight ? 'break-words' : 'truncate';

    return (
      <button
        key={details.id}
        type='button'
        onClick={() => onOpen(event)}
        className={cn(
          'absolute z-10 flex flex-col items-start overflow-hidden rounded border text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
          isTight ? 'px-1 py-1 text-[11px] leading-tight' : 'px-2 py-1.5 text-xs leading-snug',
          isMuted ? 'border-gray-300 bg-gray-100 text-gray-600' : (gridEventTone(event) ?? CLASS_TONE),
        )}
        style={{
          top: `${timeline.topOf(start)}px`,
          height: `${Math.max(((end - start) / 60) * timeline.hourHeight, 28)}px`,
          left: `calc(${width * column}% + 2px)`,
          width: `calc(${width}% - 4px)`,
        }}
      >
        <span
          className={cn(
            'w-full font-semibold',
            isTight ? 'line-clamp-2 shrink-0 break-words hyphens-auto' : 'truncate text-sm',
          )}
        >
          {details.name}
        </span>
        <span className={cn('w-full', line)}>
          {details.isCancelled ? t('schedules:classCancelledBadge') : timeLabel}
        </span>
        {isTight ? (
          <>
            <span className={cn('w-full', line)}>{details.room}</span>
            <span className='w-full truncate'>{details.instructorName}</span>
          </>
        ) : (
          <span className={cn('w-full', line)}>
            {[details.room, details.instructorName].filter(Boolean).join(' · ')}
          </span>
        )}
      </button>
    );
  };

  return (
    <section className='grid grid-cols-1 gap-2'>
      <div className='grid grid-cols-7 gap-1' role='group' aria-label={t('common:day')}>
        {Array.from({ length: 7 }, (_, index) => {
          const date = addDays(parseISO(weekDate), index);
          const day = format(date, 'yyyy-MM-dd');
          const count = (byDay[day] ?? []).filter(event => !isAgendaEvent(event) && !event.is_cancelled).length;
          const isSelected = day === selectedDay;
          const dayName = format(date, hideDates ? 'EEEE' : 'EEEE d MMM', { locale });

          return (
            <button
              key={day}
              type='button'
              aria-pressed={isSelected}
              aria-label={`${dayName}, ${t('schedules:classCount', { count })}`}
              onClick={() => onSelectDay(day)}
              className={cn(
                'flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-lg border border-border bg-white text-xs',
                isPastDay(date) && 'bg-gray-100 text-gray-500',
                tagsByDate.get(day) && 'border-amber-300 bg-amber-100',
                isSelected && 'border-primary bg-primary text-white',
              )}
            >
              <span>{format(date, 'EEEEEE', { locale })}</span>
              {hideDates ? null : <span className='text-base font-semibold leading-tight'>{format(date, 'd')}</span>}
              <span>{count}</span>
            </button>
          );
        })}
      </div>

      <div className='flex min-h-11 items-center justify-between gap-2'>
        <p className='m-0 font-semibold'>
          <span className='inline-block first-letter:uppercase'>
            {format(selectedDate, hideDates ? 'EEEE' : 'EEEE d MMM', { locale })}
          </span>
          {selectedTag ? (
            <span className={cn('ml-2 rounded-full px-2 py-0.5 text-xs font-semibold', selectedTag.tone)}>
              {t(selectedTag.labelKey)}
            </span>
          ) : null}
        </p>
        {canAddToDay ? (
          <button
            type='button'
            className='min-h-11 shrink-0 px-1 text-sm font-semibold text-primary'
            onClick={() => onAdd?.(selectedDay, firstFreeHour(DEFAULT_START_HOUR, 22) ?? DEFAULT_START_HOUR)}
          >
            + {t('schedules:addClass')}
          </button>
        ) : null}
      </div>

      <div
        className={cn('relative ml-10 border-l border-gray-200', !canAddToDay && 'bg-gray-50')}
        style={{ height: `${timeline.height}px` }}
      >
        {timeline.segments.map(segment => {
          const freeHour = firstFreeHour(segment.from, segment.to);

          if (segment.isGap) {
            return (
              <button
                key={segment.from}
                type='button'
                disabled={freeHour === null}
                onClick={() => freeHour !== null && onAdd?.(selectedDay, freeHour)}
                className='absolute inset-x-0.5 flex h-11 items-center justify-between gap-2 rounded-md border border-dashed border-border px-2 text-[13px] text-muted-foreground'
                style={{ top: `${segment.top + 6}px` }}
              >
                <span>{t('schedules:freeRange', { from: hourLabel(segment.from), to: hourLabel(segment.to) })}</span>
                {freeHour !== null ? <span className='font-semibold text-primary'>+ {t('schedules:add')}</span> : null}
              </button>
            );
          }

          return (
            <div
              key={segment.from}
              className='absolute inset-x-0 border-t border-gray-200'
              style={{ top: `${segment.top}px`, height: `${timeline.hourHeight}px` }}
            >
              <span className='absolute -left-10 -translate-y-1/2 text-xs text-gray-500'>
                {hourLabel(segment.from)}
              </span>
              {freeHour !== null ? (
                <button
                  type='button'
                  className='absolute inset-0 w-full'
                  aria-label={t('schedules:addClassAt', { time: hourLabel(segment.from) })}
                  onClick={() => onAdd?.(selectedDay, freeHour)}
                />
              ) : null}
            </div>
          );
        })}
        {placed.map(renderEvent)}
      </div>
    </section>
  );
}
