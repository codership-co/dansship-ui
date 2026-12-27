import { describe, expect, it } from 'vitest';

import {
  freeHours,
  type FreeTimes,
  hourToIso,
  isWeekly,
  pickHour,
  repeatWeekly,
  setDate,
  takenDates,
  toFreeTimes,
} from './rental-schedule';

const DAY = '2026-10-13';
// Free from 8 to 12 and from 14 to 15.
const FREE: FreeTimes = { [DAY]: { 8: 12, 9: 12, 10: 12, 11: 12, 14: 15 } };
const pick = (start: number | null, end: number, hour: number) =>
  pickHour(FREE, start === null ? undefined : { day: DAY, start, end }, DAY, hour, 2);

describe('rental schedule', () => {
  it('reads the free hours of the API in Bogotá, up to the midnight that ends the day', () => {
    const free = toFreeTimes([
      { date: DAY, starts: [{ start_time: '2026-10-14T03:00:00Z', latest_end_time: '2026-10-14T05:00:00Z' }] },
      { date: '2026-10-14', starts: [] },
    ]);

    expect(free).toEqual({ [DAY]: { 22: 24 }, '2026-10-14': {} });
    expect(freeHours(free, DAY)).toEqual([22]);
    expect(hourToIso(DAY, 24)).toBe('2026-10-14T05:00:00.000Z');
  });

  it('starts with the charged minimum, or one hour when it does not fit', () => {
    expect(pick(null, 0, 8)).toEqual({ day: DAY, start: 8, end: 10 });
    expect(pick(null, 0, 14)).toEqual({ day: DAY, start: 14, end: 15 });
  });

  it('extends to both sides and trims from inside', () => {
    expect(pick(9, 11, 11)).toMatchObject({ start: 9, end: 12 });
    expect(pick(9, 11, 8)).toMatchObject({ start: 8, end: 11 });
    expect(pick(8, 12, 10)).toMatchObject({ start: 8, end: 10 });
    expect(pick(8, 12, 8)).toMatchObject({ start: 9, end: 12 });
    expect(pick(8, 9, 8)).toBeNull();
  });

  it('starts again when the hours in between are taken', () => {
    expect(pick(8, 10, 14)).toEqual({ day: DAY, start: 14, end: 15 });
  });

  it('keeps one schedule per day, in order', () => {
    const later = { day: '2026-10-20', start: 9, end: 11 };
    const first = { day: DAY, start: 8, end: 10 };

    expect(setDate([later], DAY, first)).toEqual([first, later]);
    expect(setDate([first, later], DAY, null)).toEqual([later]);
  });

  it('repeats every week and keeps the days already chosen', () => {
    const first = { day: '2026-12-22', start: 8, end: 10 };
    const kept = { day: '2026-12-29', start: 14, end: 15 };
    const dates = repeatWeekly([first, kept], first, 3);

    expect(dates).toEqual([first, kept, { ...first, day: '2027-01-05' }]);
    expect(isWeekly(dates.map(date => date.day))).toBe(true);
    expect(isWeekly(['2026-10-13', '2026-10-14'])).toBe(false);
  });

  it('marks as taken only the days it knows about', () => {
    const taken = { day: DAY, start: 11, end: 13 };

    expect(takenDates(FREE, [taken, { day: '2027-01-01', start: 8, end: 10 }])).toEqual([taken]);
  });
});
