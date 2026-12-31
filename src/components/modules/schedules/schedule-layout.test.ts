import { describe, expect, it } from 'vitest';

import { buildDayTimeline, placeDayEvents } from './schedule-layout';

import type { ScheduledClass } from '@core/api';

const at = (time: string) => new Date(`2027-01-06T${time}:00`).toISOString();
const item = (id: string, start: string, end: string, room = 'pole') =>
  ({ id, room_id: room, start_time: at(start), end_time: at(end) }) as ScheduledClass;
const rooms = new Map([
  ['pole', 'Pole'],
  ['aereos', 'Aéreos'],
  ['nova', 'Nova'],
  ['bloom', 'Bloom'],
]);

describe('placeDayEvents', () => {
  it('puts simultaneous classes side by side, in the order of the rooms', () => {
    const placed = placeDayEvents(
      [
        item('c', '18:30', '19:30', 'nova'),
        item('a', '18:30', '19:30', 'pole'),
        item('d', '18:30', '19:30', 'bloom'),
        item('b', '18:30', '19:30', 'aereos'),
        item('later', '19:30', '20:30'),
      ],
      rooms,
    );

    expect(placed.slice(0, 4).map(({ event, column, columnsCount }) => [event.room_id, column, columnsCount])).toEqual([
      ['pole', 0, 4],
      ['aereos', 1, 4],
      ['nova', 2, 4],
      ['bloom', 3, 4],
    ]);
    expect(placed[4]).toMatchObject({ column: 0, columnsCount: 1 });
  });

  it('reuses a column once its class ends', () => {
    const placed = placeDayEvents(
      [
        item('long', '17:00', '20:00'),
        item('first', '17:00', '18:00', 'nova'),
        item('second', '18:00', '19:00', 'nova'),
      ],
      rooms,
    );
    const second = placed.find(({ start }) => start === 18 * 60);

    expect(second).toMatchObject({ column: 1, columnsCount: 2 });
  });

  it('ends at midnight, not before it starts', () => {
    expect(placeDayEvents([item('late', '23:00', '00:00')])[0]).toMatchObject({ start: 1380, end: 1440 });
  });
});

describe('buildDayTimeline', () => {
  it('folds a gap of three hours or more and keeps the classes in place', () => {
    const { segments, topOf, height, hourHeight } = buildDayTimeline(
      placeDayEvents([item('morning', '07:00', '08:00'), item('evening', '17:30', '18:30')]),
    );

    expect(segments.filter(segment => segment.isGap)).toEqual([{ from: 8, to: 17, top: 128, isGap: true }]);
    expect(hourHeight).toBe(64);
    // 6:00 and 7:00, the folded gap, and half of 17:00.
    expect(topOf(17.5 * 60)).toBe(2 * 64 + 56 + 32);
    expect(height).toBe(5 * 64 + 56);
  });

  it('gives more height to a day with three classes at once', () => {
    const { hourHeight } = buildDayTimeline(
      placeDayEvents([
        item('a', '18:00', '19:00'),
        item('b', '18:00', '19:00', 'nova'),
        item('c', '18:00', '19:00', 'bloom'),
      ]),
    );

    expect(hourHeight).toBe(100);
  });

  it('offers the hours of an empty day', () => {
    const { segments } = buildDayTimeline([]);

    expect(segments).toHaveLength(6);
    expect(segments.every(segment => !segment.isGap)).toBe(true);
  });
});
