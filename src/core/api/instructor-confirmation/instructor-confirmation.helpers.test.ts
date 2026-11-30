import { describe, expect, it } from 'vitest';

import {
  applyConfirmationDraft,
  CONFIRMATION_LEAD_OPTIONS,
  CONFIRMATION_TIME_OPTIONS,
  type ConfirmationRuleDraft,
  conflictingConfirmationCombos,
  draftFromConfirmationRule,
  expandConfirmationDraft,
  formatConfirmationClock,
  formatConfirmationLead,
  instructorConfirmationErrorKey,
  previewConfirmationSend,
  removeConfirmationRule,
} from './instructor-confirmation.helpers';
import { type InstructorConfirmationRule } from './instructor-confirmation.models';

import { DansshipAPIError } from '@core/api';

const SUNDAY_MORNING: InstructorConfirmationRule = {
  id: 'r1',
  weekday: 6,
  day_part: 'morning',
  timing: 'fixed_time',
  lead_minutes: null,
  send_time: '20:00:00',
  days_before: 1,
  updated_at: '2026-11-26T20:00:00Z',
};

const WEDNESDAY_AFTERNOON: InstructorConfirmationRule = {
  id: 'r2',
  weekday: 2,
  day_part: 'afternoon',
  timing: 'lead',
  lead_minutes: 120,
  send_time: null,
  days_before: null,
  updated_at: '2026-11-26T20:00:00Z',
};

const leadDraft = (overrides: Partial<ConfirmationRuleDraft> = {}): ConfirmationRuleDraft => ({
  weekdays: [1],
  part: 'afternoon',
  timing: 'lead',
  leadMinutes: 60,
  sendTime: '20:00',
  daysBefore: 1,
  ...overrides,
});

describe('options and formats', () => {
  it('offers 30 min to 24 h in steps of 30 and times on :00 or :30', () => {
    expect(CONFIRMATION_LEAD_OPTIONS[0]).toBe(30);
    expect(CONFIRMATION_LEAD_OPTIONS.at(-1)).toBe(1440);
    expect(CONFIRMATION_LEAD_OPTIONS).toHaveLength(48);
    expect(CONFIRMATION_TIME_OPTIONS.slice(0, 3)).toEqual(['00:00', '00:30', '01:00']);
    expect(CONFIRMATION_TIME_OPTIONS.at(-1)).toBe('23:30');
  });

  it('formats leads and clock times like the admin', () => {
    expect(formatConfirmationLead(30)).toBe('30 min');
    expect(formatConfirmationLead(120)).toBe('2 h');
    expect(formatConfirmationLead(90)).toBe('1 h 30 min');
    expect(formatConfirmationClock('20:00:00')).toBe('8:00 p. m.');
    expect(formatConfirmationClock('00:30')).toBe('12:30 a. m.');
    expect(formatConfirmationClock('12:00')).toBe('12:00 p. m.');
  });
});

describe('drafts', () => {
  it('expands "Ambas" into morning and afternoon for every chosen day', () => {
    expect(expandConfirmationDraft({ weekdays: [6, 1, 1], part: 'both' })).toEqual([
      { weekday: 1, dayPart: 'morning' },
      { weekday: 1, dayPart: 'afternoon' },
      { weekday: 6, dayPart: 'morning' },
      { weekday: 6, dayPart: 'afternoon' },
    ]);
  });

  it('keeps the other exceptions and adds the new ones, sorted, as API inputs', () => {
    const next = applyConfirmationDraft([SUNDAY_MORNING, WEDNESDAY_AFTERNOON], leadDraft({ weekdays: [0, 4] }), null);

    expect(next).toEqual([
      { weekday: 0, day_part: 'afternoon', timing: 'lead', lead_minutes: 60 },
      { weekday: 2, day_part: 'afternoon', timing: 'lead', lead_minutes: 120 },
      { weekday: 4, day_part: 'afternoon', timing: 'lead', lead_minutes: 60 },
      { weekday: 6, day_part: 'morning', timing: 'fixed_time', send_time: '20:00', days_before: 1 },
    ]);
  });

  it('replaces a clashing exception and the one being edited', () => {
    const draft = leadDraft({ weekdays: [6], part: 'morning', timing: 'fixed_time', sendTime: '21:30', daysBefore: 0 });

    expect(conflictingConfirmationCombos([SUNDAY_MORNING], draft, null)).toEqual([{ weekday: 6, dayPart: 'morning' }]);
    expect(conflictingConfirmationCombos([SUNDAY_MORNING], draft, '6-morning')).toEqual([]);

    const edited = applyConfirmationDraft(
      [SUNDAY_MORNING, WEDNESDAY_AFTERNOON],
      { ...draft, weekdays: [5] },
      '6-morning',
    );

    expect(edited.map(rule => `${rule.weekday}-${rule.day_part}`)).toEqual(['2-afternoon', '5-morning']);
    expect(edited[1]).toEqual({
      weekday: 5,
      day_part: 'morning',
      timing: 'fixed_time',
      send_time: '21:30',
      days_before: 0,
    });
  });

  it('removes one exception and reopens a stored rule as a draft', () => {
    expect(removeConfirmationRule([SUNDAY_MORNING, WEDNESDAY_AFTERNOON], '6-morning')).toEqual([
      { weekday: 2, day_part: 'afternoon', timing: 'lead', lead_minutes: 120 },
    ]);
    expect(draftFromConfirmationRule(SUNDAY_MORNING)).toEqual({
      weekdays: [6],
      part: 'morning',
      timing: 'fixed_time',
      leadMinutes: 120,
      sendTime: '20:00',
      daysBefore: 1,
    });
  });
});

describe('preview', () => {
  it('moves a long lead to the previous day', () => {
    expect(previewConfirmationSend(6, 'morning', leadDraft({ leadMinutes: 600 }))).toMatchObject({
      classTime: '09:00',
      sendWeekday: 5,
      sendTime: '23:00',
      previousDay: true,
    });
    expect(previewConfirmationSend(2, 'afternoon', leadDraft({ leadMinutes: 120 }))).toMatchObject({
      sendWeekday: 2,
      sendTime: '16:00',
      previousDay: false,
    });
  });

  it('flags a same-day fixed time at or after the first class', () => {
    const fixed = (sendTime: string, daysBefore: 0 | 1) =>
      previewConfirmationSend(0, 'morning', leadDraft({ timing: 'fixed_time', sendTime, daysBefore }));

    expect(fixed('20:00', 1)).toMatchObject({ sendWeekday: 6, previousDay: true, afterFirstClass: false });
    expect(fixed('07:00', 0)).toMatchObject({ sendWeekday: 0, afterFirstClass: false });
    expect(fixed('09:00', 0).afterFirstClass).toBe(true);
  });
});

describe('errors', () => {
  it('maps known codes and falls back for the rest', () => {
    const apiError = (code: string) => new DansshipAPIError({ error_code: code } as never, 422);

    expect(instructorConfirmationErrorKey(apiError('INSTRUCTOR_CONFIRMATION_RULE_DUPLICATED'), 'fallback')).toBe(
      'errors:codes.INSTRUCTOR_CONFIRMATION_RULE_DUPLICATED',
    );
    expect(instructorConfirmationErrorKey(apiError('SOMETHING_ELSE'), 'fallback')).toBe('fallback');
    expect(instructorConfirmationErrorKey(new Error('boom'), 'fallback')).toBe('fallback');
  });
});
