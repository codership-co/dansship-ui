import { describe, expect, it } from 'vitest';

import {
  type LabeledFinderGroup,
  groupClassesByDate,
  groupUsualSlotsByWeekday,
  readClassFinderFilter,
  resolveClassFinderSelection,
  toFinderSlug,
  withClassFinderFilter,
} from './class-finder';
import { formatColombiaTime, formatColombiaTimeRange, formatWallTime } from './date';

import type { ScheduledClass } from '@core/api';

const item = (id: string, name: string) => ({ id, name, next_start_time: null, usual_slots: [] });
const groups: Array<LabeledFinderGroup> = [
  { id: 't1', name: 'Aéreos', classes: [item('c1', 'Lira'), item('c2', 'Telas')] },
  { id: null, name: 'Otras clases', classes: [item('c3', 'Lira')] },
];

describe('class finder link', () => {
  it('writes readable names', () => {
    expect(toFinderSlug('Twerking Iniciación')).toBe('twerking-iniciacion');
    expect(toFinderSlug(' K-pop ')).toBe('k-pop');
  });

  it('reads a type or a class, and the class wins', () => {
    expect(readClassFinderFilter(new URLSearchParams('tipo=aereos'))).toEqual({ kind: 'type', slug: 'aereos' });
    expect(readClassFinderFilter(new URLSearchParams('tipo=aereos&clase=lira'))).toEqual({
      kind: 'class',
      slug: 'lira',
    });
    expect(readClassFinderFilter(new URLSearchParams('for=minor-1'))).toBeNull();
  });

  it('changes the filter and keeps the rest of the link', () => {
    const params = new URLSearchParams('for=minor-1&tipo=pole');

    expect(withClassFinderFilter(params, { kind: 'class', slug: 'lira' }).toString()).toBe('for=minor-1&clase=lira');
    expect(withClassFinderFilter(params, null).toString()).toBe('for=minor-1');
  });
});

describe('resolveClassFinderSelection', () => {
  it('finds a type with its classes', () => {
    expect(resolveClassFinderSelection(groups, { kind: 'type', slug: 'aereos' })).toMatchObject({
      name: 'Aéreos',
      classes: [{ id: 'c1' }, { id: 'c2' }],
    });
  });

  it('joins the classes with the same name', () => {
    const selection = resolveClassFinderSelection(groups, { kind: 'class', slug: 'lira' });

    expect(selection?.classes.map(entry => entry.id)).toEqual(['c1', 'c3']);
  });

  it('ignores a name that is no longer there', () => {
    expect(resolveClassFinderSelection(groups, { kind: 'type', slug: 'yoga' })).toBeNull();
    expect(resolveClassFinderSelection(groups, null)).toBeNull();
  });
});

describe('class finder dates', () => {
  it('groups by Bogotá day', () => {
    // 01:00 UTC on the 21st is still the 20th at 8:00 p.m. in Bogotá.
    const classes = ['2026-12-20T15:00:00Z', '2026-12-21T01:00:00Z', '2026-12-21T15:00:00Z'].map(
      (start_time, id) => ({ id: String(id), start_time }) as ScheduledClass,
    );

    expect(groupClassesByDate(classes).map(day => [day.day, day.classes.length])).toEqual([
      ['2026-12-20', 2],
      ['2026-12-21', 1],
    ]);
  });

  it('joins the usual times of a weekday', () => {
    expect(
      groupUsualSlotsByWeekday([
        { weekday: 1, start_time: '07:00:00' },
        { weekday: 1, start_time: '18:30:00' },
        { weekday: 4, start_time: '18:30:00' },
      ]),
    ).toEqual([
      { weekday: 1, times: ['7:00 a.m.', '6:30 p.m.'] },
      { weekday: 4, times: ['6:30 p.m.'] },
    ]);
  });

  it('writes times in Bogotá, noon and midnight included', () => {
    expect(formatColombiaTime('2026-12-20T17:00:00Z')).toBe('12:00 p.m.');
    expect(formatWallTime('00:15:00')).toBe('12:15 a.m.');
    expect(formatColombiaTimeRange('2026-12-20T23:00:00Z', '2026-12-21T00:00:00Z')).toBe('6:00 – 7:00 p.m.');
    expect(formatColombiaTimeRange('2026-12-20T16:30:00Z', '2026-12-20T17:30:00Z')).toBe('11:30 a.m. – 12:30 p.m.');
  });
});
