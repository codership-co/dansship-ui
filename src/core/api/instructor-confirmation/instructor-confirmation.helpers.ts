import {
  type ConfirmationDayPart,
  type ConfirmationTiming,
  type InstructorConfirmationRule,
  type InstructorConfirmationRuleInput,
} from './instructor-confirmation.models';

import { DansshipAPIError } from '@core/api';

const pad = (value: number) => String(value).padStart(2, '0');

/** `common:days.<key>`, indexed by the API weekday (0 = Monday). */
export const CONFIRMATION_WEEKDAY_KEYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

export const CONFIRMATION_DAY_PARTS: ReadonlyArray<ConfirmationDayPart> = ['morning', 'afternoon'];

export type ConfirmationPartSelection = ConfirmationDayPart | 'both';

const STEP_MINUTES = 30;

/** 30 min … 24 h in steps of 30 min (same range the API accepts). */
export const CONFIRMATION_LEAD_OPTIONS: ReadonlyArray<number> = Array.from(
  { length: (24 * 60) / STEP_MINUTES },
  (_, index) => (index + 1) * STEP_MINUTES,
);

/** "00:00" … "23:30": fixed times on :00 or :30. */
export const CONFIRMATION_TIME_OPTIONS: ReadonlyArray<string> = Array.from({ length: 48 }, (_, index) =>
  minutesToClock(index * STEP_MINUTES),
);

/** First class used by the dialog preview: 9:00 a. m. in the morning, 6:00 p. m. in the afternoon. */
export const CONFIRMATION_PREVIEW_CLASS_TIME: Record<ConfirmationDayPart, string> = {
  morning: '09:00',
  afternoon: '18:00',
};

function minutesToClock(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;

  return `${pad(Math.floor(normalized / 60))}:${pad(normalized % 60)}`;
}

function clockToMinutes(clock: string): number {
  const [hours, minutes] = clock.split(':').map(Number);

  return hours * 60 + minutes;
}

/** "20:00:00" → "20:00". */
export function normalizeClock(value: string | null | undefined): string {
  return (value ?? '').slice(0, 5);
}

/** "20:00" → "8:00 p. m." (Colombian Spanish style used across the admin). */
export function formatConfirmationClock(clock: string): string {
  const minutes = clockToMinutes(normalizeClock(clock));
  const hours = Math.floor(minutes / 60);
  const suffix = hours < 12 ? 'a. m.' : 'p. m.';

  return `${hours % 12 === 0 ? 12 : hours % 12}:${pad(minutes % 60)} ${suffix}`;
}

/** 90 → "1 h 30 min", 120 → "2 h", 30 → "30 min". */
export function formatConfirmationLead(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  if (hours === 0) {
    return `${rest} min`;
  }

  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

export function confirmationRuleKey(weekday: number, dayPart: ConfirmationDayPart): string {
  return `${weekday}-${dayPart}`;
}

/** Monday → Sunday, morning before afternoon (the API's order). */
export function sortConfirmationRules<T extends InstructorConfirmationRuleInput>(rules: ReadonlyArray<T>): Array<T> {
  return [...rules].sort(
    (a, b) =>
      a.weekday - b.weekday || CONFIRMATION_DAY_PARTS.indexOf(a.day_part) - CONFIRMATION_DAY_PARTS.indexOf(b.day_part),
  );
}

export function toConfirmationRuleInput(rule: InstructorConfirmationRuleInput): InstructorConfirmationRuleInput {
  if (rule.timing === 'lead') {
    return { weekday: rule.weekday, day_part: rule.day_part, timing: 'lead', lead_minutes: rule.lead_minutes };
  }

  return {
    weekday: rule.weekday,
    day_part: rule.day_part,
    timing: 'fixed_time',
    send_time: normalizeClock(rule.send_time),
    days_before: rule.days_before ?? 0,
  };
}

/** What the dialog edits; one draft can cover several days and both parts. */
export interface ConfirmationRuleDraft {
  weekdays: ReadonlyArray<number>;
  part: ConfirmationPartSelection;
  timing: ConfirmationTiming;
  leadMinutes: number;
  sendTime: string;
  daysBefore: 0 | 1;
}

export interface ConfirmationCombo {
  weekday: number;
  dayPart: ConfirmationDayPart;
}

/** Every (weekday, day part) a draft covers; "Ambas" is morning and afternoon. */
export function expandConfirmationDraft(
  draft: Pick<ConfirmationRuleDraft, 'weekdays' | 'part'>,
): Array<ConfirmationCombo> {
  const parts = draft.part === 'both' ? CONFIRMATION_DAY_PARTS : [draft.part];

  return [...new Set(draft.weekdays)]
    .sort((a, b) => a - b)
    .flatMap(weekday => parts.map(dayPart => ({ weekday, dayPart })));
}

/** Existing exceptions the draft would replace (the one being edited does not count). */
export function conflictingConfirmationCombos(
  rules: ReadonlyArray<InstructorConfirmationRuleInput>,
  draft: ConfirmationRuleDraft,
  editingKey: string | null,
): Array<ConfirmationCombo> {
  const existing = new Set(rules.map(rule => confirmationRuleKey(rule.weekday, rule.day_part)));

  return expandConfirmationDraft(draft).filter(combo => {
    const key = confirmationRuleKey(combo.weekday, combo.dayPart);

    return existing.has(key) && key !== editingKey;
  });
}

/**
 * The full set to PUT after saving a draft: the instructor's other exceptions,
 * minus the ones the draft replaces (and the one being edited), plus the draft's.
 */
export function applyConfirmationDraft(
  rules: ReadonlyArray<InstructorConfirmationRuleInput>,
  draft: ConfirmationRuleDraft,
  editingKey: string | null,
): Array<InstructorConfirmationRuleInput> {
  const combos = expandConfirmationDraft(draft);
  const replaced = new Set(combos.map(combo => confirmationRuleKey(combo.weekday, combo.dayPart)));

  if (editingKey) {
    replaced.add(editingKey);
  }

  const kept = rules
    .filter(rule => !replaced.has(confirmationRuleKey(rule.weekday, rule.day_part)))
    .map(toConfirmationRuleInput);
  const added = combos.map(combo =>
    toConfirmationRuleInput({
      weekday: combo.weekday,
      day_part: combo.dayPart,
      timing: draft.timing,
      lead_minutes: draft.leadMinutes,
      send_time: draft.sendTime,
      days_before: draft.daysBefore,
    }),
  );

  return sortConfirmationRules([...kept, ...added]);
}

export function removeConfirmationRule(
  rules: ReadonlyArray<InstructorConfirmationRuleInput>,
  key: string,
): Array<InstructorConfirmationRuleInput> {
  return rules.filter(rule => confirmationRuleKey(rule.weekday, rule.day_part) !== key).map(toConfirmationRuleInput);
}

export function draftFromConfirmationRule(rule: InstructorConfirmationRule): ConfirmationRuleDraft {
  return {
    weekdays: [rule.weekday],
    part: rule.day_part,
    timing: rule.timing,
    leadMinutes: rule.lead_minutes ?? 120,
    sendTime: rule.send_time ? normalizeClock(rule.send_time) : '20:00',
    daysBefore: rule.days_before === 1 ? 1 : 0,
  };
}

export const EMPTY_CONFIRMATION_DRAFT: ConfirmationRuleDraft = {
  weekdays: [],
  part: 'morning',
  timing: 'lead',
  leadMinutes: 120,
  sendTime: '20:00',
  daysBefore: 1,
};

export interface ConfirmationPreview {
  weekday: number;
  dayPart: ConfirmationDayPart;
  classTime: string;
  /** Weekday the message goes out (the class day or the day before). */
  sendWeekday: number;
  sendTime: string;
  previousDay: boolean;
  /** Fixed time on the class day at or after the sample first class: that class is not cancelled. */
  afterFirstClass: boolean;
}

/** When the message would go out for a sample first class (preview copy is built by the UI). */
export function previewConfirmationSend(
  weekday: number,
  dayPart: ConfirmationDayPart,
  draft: Pick<ConfirmationRuleDraft, 'timing' | 'leadMinutes' | 'sendTime' | 'daysBefore'>,
): ConfirmationPreview {
  const classTime = CONFIRMATION_PREVIEW_CLASS_TIME[dayPart];
  const classMinutes = clockToMinutes(classTime);

  if (draft.timing === 'lead') {
    const sendMinutes = classMinutes - draft.leadMinutes;
    const previousDay = sendMinutes < 0;

    return {
      weekday,
      dayPart,
      classTime,
      sendWeekday: previousDay ? (weekday + 6) % 7 : weekday,
      sendTime: minutesToClock(sendMinutes),
      previousDay,
      afterFirstClass: false,
    };
  }

  const previousDay = draft.daysBefore === 1;

  return {
    weekday,
    dayPart,
    classTime,
    sendWeekday: previousDay ? (weekday + 6) % 7 : weekday,
    sendTime: normalizeClock(draft.sendTime),
    previousDay,
    afterFirstClass: !previousDay && clockToMinutes(normalizeClock(draft.sendTime)) >= classMinutes,
  };
}

const CONFIRMATION_ERROR_CODES = new Set([
  'INSTRUCTOR_PROFILE_NOT_FOUND',
  'INSTRUCTOR_CONFIRMATION_RULE_DUPLICATED',
  'INSTRUCTOR_CONFIRMATION_RULE_INVALID',
  'INSTRUCTOR_CONFIRMATION_SETTINGS_INVALID',
  'INSTRUCTOR_CONFIRMATION_WAIT_NOT_BEFORE_LEAD',
]);

export function instructorConfirmationErrorCode(error: unknown): string | null {
  if (error instanceof DansshipAPIError && CONFIRMATION_ERROR_CODES.has(error.body.error_code)) {
    return error.body.error_code;
  }

  return null;
}

/** i18n key for an API error of these endpoints (`errors:codes.*`, else a generic one). */
export function instructorConfirmationErrorKey(error: unknown, fallback: string): string {
  const code = instructorConfirmationErrorCode(error);

  return code ? `errors:codes.${code}` : fallback;
}
