import { DANSSHIP_ERROR_CODE, DansshipAPIError } from '../dansship.error';

import type { AgendaEvent } from './schedules.models';

export interface AgendaConflict {
  id: string;
  roomId: string;
  overlapStart: string;
  overlapEnd: string;
  events: [AgendaEvent, AgendaEvent];
  severity: 'high' | 'medium' | 'low';
}

function isOverlapping(first: AgendaEvent, second: AgendaEvent): boolean {
  const firstStart = new Date(first.start_time).getTime();
  const firstEnd = new Date(first.end_time).getTime();
  const secondStart = new Date(second.start_time).getTime();
  const secondEnd = new Date(second.end_time).getTime();

  return firstStart < secondEnd && secondStart < firstEnd;
}

function buildConflictSeverity(first: AgendaEvent, second: AgendaEvent): 'high' | 'medium' | 'low' {
  if (first.event_type === 'blocked_space' || second.event_type === 'blocked_space') {
    return 'high';
  }

  if (first.event_type === 'studio_class' || second.event_type === 'studio_class') {
    return 'medium';
  }

  return 'low';
}

export function buildAgendaConflicts(events: Array<AgendaEvent>): Array<AgendaConflict> {
  const byRoom = new Map<string, Array<AgendaEvent>>();

  events.forEach(event => {
    const current = byRoom.get(event.room_id);

    if (current) {
      current.push(event);

      return;
    }

    byRoom.set(event.room_id, [event]);
  });

  const conflicts: Array<AgendaConflict> = [];

  byRoom.forEach((roomEvents, roomId) => {
    const orderedEvents = [...roomEvents].sort(
      (left, right) => new Date(left.start_time).getTime() - new Date(right.start_time).getTime(),
    );

    for (let index = 0; index < orderedEvents.length; index += 1) {
      const current = orderedEvents[index];

      for (let compareIndex = index + 1; compareIndex < orderedEvents.length; compareIndex += 1) {
        const candidate = orderedEvents[compareIndex];

        if (!isOverlapping(current, candidate)) {
          const currentEnd = new Date(current.end_time).getTime();
          const candidateStart = new Date(candidate.start_time).getTime();

          if (candidateStart >= currentEnd) {
            break;
          }

          continue;
        }

        const overlapStart = new Date(
          Math.max(new Date(current.start_time).getTime(), new Date(candidate.start_time).getTime()),
        ).toISOString();
        const overlapEnd = new Date(
          Math.min(new Date(current.end_time).getTime(), new Date(candidate.end_time).getTime()),
        ).toISOString();

        conflicts.push({
          id: `${roomId}:${current.source_id}:${candidate.source_id}:${overlapStart}`,
          roomId,
          overlapStart,
          overlapEnd,
          events: [current, candidate],
          severity: buildConflictSeverity(current, candidate),
        });
      }
    }
  });

  return conflicts.sort(
    (left, right) => new Date(left.overlapStart).getTime() - new Date(right.overlapStart).getTime(),
  );
}

const CANCEL_CLASS_ERROR_CODES = new Set<string>([
  DANSSHIP_ERROR_CODE.SCHEDULE_CANCEL_NOTE_REQUIRED,
  DANSSHIP_ERROR_CODE.SCHEDULE_CLASS_ALREADY_BILLED,
  DANSSHIP_ERROR_CODE.SCHEDULE_CLASS_CREDITS_MUST_BE_RETURNED,
]);

/** i18n key for a failed published-class cancellation. */
export function cancelClassErrorKey(error: unknown): string {
  if (error instanceof DansshipAPIError && CANCEL_CLASS_ERROR_CODES.has(error.body.error_code)) {
    return `errors:codes.${error.body.error_code}`;
  }

  return 'schedules:classCancelFailed';
}

/** Codes of ADR-092 with their own copy in `errors:codes`. */
const SCHEDULE_ERROR_CODES = new Set<string>([
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_NOT_FOUND,
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_NAME_TAKEN,
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_ACTIVE,
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_ACTIVATION_CONFLICT,
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_CLASS_NOT_FOUND,
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_CLASS_INVALID,
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_EMPTY,
  DANSSHIP_ERROR_CODE.SCHEDULE_WEEK_NOT_FUTURE,
  DANSSHIP_ERROR_CODE.SCHEDULE_WEEK_DRAFT_NOT_EMPTY,
  DANSSHIP_ERROR_CODE.SCHEDULE_WEEK_ALREADY_PUBLISHED,
  DANSSHIP_ERROR_CODE.SCHEDULE_WEEK_CHANGED,
  DANSSHIP_ERROR_CODE.SCHEDULE_PENDING_CLASS_NOT_FOUND,
  DANSSHIP_ERROR_CODE.SCHEDULE_SPECIAL_DATE_PAST,
  DANSSHIP_ERROR_CODE.SCHEDULE_HOLIDAY_RULE_INVALID,
]);

const SCHEDULE_CONFLICT_KEYS: Record<string, string> = {
  [DANSSHIP_ERROR_CODE.SCHEDULE_ROOM_OVERLAP_CONFLICT]: 'schedules:conflictRoom',
  [DANSSHIP_ERROR_CODE.AGENDA_ROOM_OCCUPANCY_CONFLICT]: 'schedules:conflictRoom',
  [DANSSHIP_ERROR_CODE.SCHEDULE_INSTRUCTOR_OVERLAP_CONFLICT]: 'schedules:conflictInstructor',
  [DANSSHIP_ERROR_CODE.INSTRUCTOR_SCHEDULE_CONFLICT]: 'schedules:conflictInstructor',
};

/** i18n key for a failed change of the schedule or of its templates. */
export function scheduleErrorKey(error: unknown, fallback: string): string {
  if (!(error instanceof DansshipAPIError)) {
    return fallback;
  }

  const code = error.body.error_code;

  return SCHEDULE_ERROR_CODES.has(code) ? `errors:codes.${code}` : (SCHEDULE_CONFLICT_KEYS[code] ?? fallback);
}
