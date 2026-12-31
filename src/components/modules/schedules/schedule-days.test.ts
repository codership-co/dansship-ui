import { describe, expect, it } from 'vitest';

import { dayTag, templateClassToScheduled, templateDate, templateWeekday } from './schedule-days';

import type { ScheduleSpecialDay, ScheduleTemplateClass } from '@core/api';

const day = (overrides: Partial<ScheduleSpecialDay>): ScheduleSpecialDay => ({
  date: '2027-01-11',
  mode: 'holiday',
  default_mode: 'holiday',
  holiday_name: 'Día de los Reyes Magos',
  is_custom: false,
  reason: null,
  ...overrides,
});

describe('dayTag', () => {
  it.each([
    ['a public holiday', day({}), 'schedules:dayTag.publicHoliday'],
    ['a marked day', day({ holiday_name: null, default_mode: 'normal' }), 'schedules:dayTag.holiday'],
    ['a closed holiday', day({ mode: 'closed' }), 'schedules:dayTag.closed'],
    ['a holiday put back to normal', day({ mode: 'normal' }), 'schedules:dayTag.normal'],
  ])('marks %s', (_case, special, label) => {
    expect(dayTag(special)?.labelKey).toBe(label);
  });

  it('leaves a holiday on a weekend, and any other day, without mark', () => {
    expect(dayTag(day({ mode: 'normal', default_mode: 'normal' }))).toBeNull();
    expect(dayTag(undefined)).toBeNull();
  });
});

describe('template days', () => {
  it('goes from weekday to date and back', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(weekday => templateWeekday(templateDate(weekday)))).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('draws a class at its wall time', () => {
    const item = { id: 'c', weekday: 7, start_time: '18:30:00', end_time: '19:30:00' } as ScheduleTemplateClass;
    const start = new Date(templateClassToScheduled(item).start_time);

    expect([start.getDay(), start.getHours(), start.getMinutes()]).toEqual([0, 18, 30]);
  });
});
