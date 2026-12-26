import { describe, expect, it } from 'vitest';

import { isSeriesScheduleComplete } from './studio-rental-helpers';

import type { RentalSeriesSchedule } from '@core/api';

const schedule = (overrides: Partial<RentalSeriesSchedule> = {}): RentalSeriesSchedule => ({
  day_of_week: 'tuesday',
  start_time: '09:00:00',
  end_time: '10:00:00',
  series_start_date: '2026-12-29',
  series_end_date: '2027-01-26',
  occurrence_count: null,
  ...overrides,
});

describe('isSeriesScheduleComplete', () => {
  it('accepts a schedule by end date or by number of dates', () => {
    expect(isSeriesScheduleComplete(schedule())).toBe(true);
    expect(isSeriesScheduleComplete(schedule({ series_end_date: null, occurrence_count: 4 }))).toBe(true);
  });

  it.each([
    ['the times are inverted', { end_time: '08:00:00' }],
    ['a time was cleared', { end_time: ':00' }],
    ['the end is before the start', { series_end_date: '2026-12-01' }],
    ['there is no start', { series_start_date: '' }],
    ['the end date was cleared', { series_end_date: '', occurrence_count: null }],
    ['there are no dates', { series_end_date: null, occurrence_count: 0 }],
  ])('waits when %s', (_, overrides) => {
    expect(isSeriesScheduleComplete(schedule(overrides))).toBe(false);
  });
});
