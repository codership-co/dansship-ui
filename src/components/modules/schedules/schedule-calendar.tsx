import { addDays, format, isWithinInterval, parseISO, startOfDay } from 'date-fns';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ClassSummaryDialog } from './class-summary-dialog';
import { ScheduleDayView } from './schedule-day-view';
import { ScheduleGrid } from './schedule-grid';
import { describeGridEvent, isAgendaEvent, type GridEvent, type RoomNames, type RosterTarget } from './schedule-layout';

import type { ScheduledClass, ScheduleSpecialDay, ScheduleStatus } from '@core/api';

interface ScheduleCalendarProps {
  /** One day at a time instead of the whole week (ADR-092). */
  isPhone: boolean;
  /** The Monday (yyyy-MM-dd). */
  weekDate: string;
  classes: Array<ScheduledClass>;
  events?: Array<GridEvent>;
  roomNames: RoomNames;
  dayColumnMinWidth: number;
  hideDates?: boolean;
  specialDays?: Array<ScheduleSpecialDay>;
  scheduleStatus?: ScheduleStatus;
  /** Absent when the week cannot change. */
  onAdd?: (date: string, time: string) => void;
  canOpenClass: (item: ScheduledClass) => boolean;
  /** The class opens only to be looked at or cancelled. */
  isClassLocked?: (item: ScheduledClass) => boolean;
  onOpenClass: (item: ScheduledClass) => void;
  allowPastClassClick?: boolean;
  onViewRoster?: (target: RosterTarget, title: string) => void;
}

const hourToTime = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

/** The day shown first on a phone: today when it is in the week, its Monday otherwise. */
function defaultDay(weekDate: string, hideDates: boolean): string {
  const start = parseISO(weekDate);
  const today = startOfDay(new Date());

  return !hideDates && isWithinInterval(today, { start, end: addDays(start, 6) })
    ? format(today, 'yyyy-MM-dd')
    : weekDate;
}

/** The classes of a week or of a template: the grid on a computer, one day at a time on a phone. */
export function ScheduleCalendar({
  isPhone,
  weekDate,
  classes,
  events = [],
  roomNames,
  dayColumnMinWidth,
  hideDates = false,
  specialDays,
  scheduleStatus,
  onAdd,
  canOpenClass,
  isClassLocked,
  onOpenClass,
  allowPastClassClick,
  onViewRoster,
}: ScheduleCalendarProps) {
  const { t } = useTranslation();
  // Tagged with its week, so another week starts on its own day.
  const [chosenDay, setChosenDay] = useState<{ week: string; day: string } | null>(null);
  const [summary, setSummary] = useState<GridEvent | null>(null);
  const selectedDay = chosenDay?.week === weekDate ? chosenDay.day : defaultDay(weekDate, hideDates);
  const shared = { weekDate, classes, events, hideDates, specialDays, roomNames, scheduleStatus };

  if (!isPhone) {
    const viewRoster = (target: RosterTarget) => {
      const source = [...classes, ...events].find(event => describeGridEvent(event, t).rosterTarget?.id === target.id);

      onViewRoster?.(target, source ? describeGridEvent(source, t).name : '');
    };

    return (
      <ScheduleGrid
        {...shared}
        dayColumnMinWidth={dayColumnMinWidth}
        onSlotClick={(date, hour) => onAdd?.(date, hourToTime(hour))}
        onAddAtTime={onAdd}
        allowPastClassClick={allowPastClassClick}
        onClassClick={event => !isAgendaEvent(event) && onOpenClass(event)}
        onViewRoster={onViewRoster ? viewRoster : undefined}
      />
    );
  }

  const summaryDetails = summary ? describeGridEvent(summary, t) : null;
  const summaryClass = summary && !isAgendaEvent(summary) ? summary : null;
  const isPast = !hideDates && summary !== null && new Date(summary.start_time) <= new Date();
  const rosterTarget = summaryDetails?.rosterTarget;
  const closeAnd = (action: () => void) => () => {
    setSummary(null);
    action();
  };

  return (
    <>
      <ScheduleDayView
        {...shared}
        selectedDay={selectedDay}
        onSelectDay={day => setChosenDay({ week: weekDate, day })}
        onAdd={onAdd ? (date, hour) => onAdd(date, hourToTime(hour)) : undefined}
        onOpen={setSummary}
      />
      <ClassSummaryDialog
        event={summary}
        onClose={() => setSummary(null)}
        roomNames={roomNames}
        hideDates={hideDates}
        onViewRoster={
          onViewRoster && rosterTarget
            ? closeAnd(() => onViewRoster(rosterTarget, summaryDetails?.name ?? ''))
            : undefined
        }
        onEdit={summaryClass && canOpenClass(summaryClass) ? closeAnd(() => onOpenClass(summaryClass)) : undefined}
        isEditLocked={summaryClass ? isClassLocked?.(summaryClass) : false}
        onAddAtTime={
          onAdd && summary && !isPast && !summaryDetails?.isCancelled
            ? closeAnd(() => {
                const start = new Date(summary.start_time);
                onAdd(format(start, 'yyyy-MM-dd'), format(start, 'HH:mm'));
              })
            : undefined
        }
      />
    </>
  );
}
