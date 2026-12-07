import { describe, expect, it } from 'vitest';

import {
  clockLabel,
  draftActRow,
  draftBreakRow,
  draftFromSchedule,
  draftPositions,
  firstUntitledRow,
  scheduleCopyText,
  schedulePlaceText,
  tabletRows,
  toSavePayload,
  unplacedActs,
} from './schedule.helpers';

import type { EventSchedule, ScheduleAct } from './schedule.models';

function act(id: string, overrides: Partial<ScheduleAct> = {}): ScheduleAct {
  return {
    act_id: id,
    signup_id: `s-${id}`,
    participant_type_name: 'Artistas',
    title: `Act ${id}`,
    performer_name: `Artist ${id}`,
    signer_name: `Artist ${id}`,
    members: [],
    status: 'approved',
    on_stage: true,
    has_track: true,
    list_answers: [],
    answers: [],
    ...overrides,
  };
}

const off = act('b', { on_stage: false, status: 'not_approved' });

const schedule: EventSchedule = {
  event_id: 'e1',
  published: false,
  published_at: null,
  updated_at: null,
  items: [
    { id: 'i1', kind: 'break', position: null, title: 'Bienvenida', approx_time: '15:30:00', act: null },
    { id: 'i2', kind: 'act', position: 1, title: null, approx_time: null, act: act('a') },
    { id: 'i3', kind: 'act', position: null, title: null, approx_time: null, act: off },
    { id: 'i4', kind: 'act', position: 2, title: null, approx_time: '16:05:00', act: act('c') },
  ],
  unplaced: [act('d')],
  warnings: [],
  counts: { acts: 2, breaks: 1, without_track: 0 },
};

const t = (key: string, options?: Record<string, unknown>) => `${key}${options ? JSON.stringify(options) : ''}`;

describe('schedule draft', () => {
  it('turns the saved rows into a draft and back into the save payload', () => {
    const rows = draftFromSchedule(schedule);

    expect(rows.map(row => [row.act?.act_id ?? row.title, row.time])).toEqual([
      ['Bienvenida', '15:30'],
      ['a', ''],
      ['b', ''],
      ['c', '16:05'],
    ]);
    expect(toSavePayload(rows)).toEqual({
      items: [
        { title: 'Bienvenida', approx_time: '15:30' },
        { act_id: 'a', approx_time: null },
        { act_id: 'b', approx_time: null },
        { act_id: 'c', approx_time: '16:05' },
      ],
    });
  });

  it('previews positions for acts on stage only', () => {
    const rows = [draftBreakRow(), ...draftFromSchedule(schedule).slice(1), draftActRow(act('d'))];

    expect(draftPositions(rows)).toEqual([null, 1, null, 2, 3]);
  });

  it('finds a row without a title', () => {
    const rows = draftFromSchedule(schedule);

    expect(firstUntitledRow(rows)).toBe(-1);
    expect(firstUntitledRow([...rows, draftBreakRow()])).toBe(4);
  });

  it('lists approved acts not in the draft, including one taken out, never one no longer approved', () => {
    const rows = draftFromSchedule(schedule).filter(row => row.act?.act_id !== 'a' && row.act?.act_id !== 'b');

    expect(unplacedActs(schedule, rows).map(item => item.act_id)).toEqual(['a', 'd']);
  });
});

describe('schedule views', () => {
  it('formats the approximate time', () => {
    expect(clockLabel('15:30:00')).toBe('3:30 p. m.');
    expect(clockLabel('09:05')).toBe('9:05 a. m.');
    expect(clockLabel('00:15:00')).toBe('12:15 a. m.');
    expect(clockLabel(null)).toBe('');
  });

  it('walks every row on the tablet except acts no longer approved', () => {
    expect(tabletRows(schedule).map(item => item.id)).toEqual(['i1', 'i2', 'i4']);
  });

  it('copies only the acts with a position, without times', () => {
    expect(scheduleCopyText('Clausura', schedule, t).split('\n')).toEqual([
      'Clausura',
      'eventos:schedule.copyLine{"position":1,"title":"Act a","performer":"Artist a"}',
      'eventos:schedule.copyLine{"position":2,"title":"Act c","performer":"Artist c"}',
    ]);
  });
});

describe('schedulePlaceText', () => {
  const es = (key: string, options?: Record<string, unknown>) =>
    ({
      'bookings:participation.schedulePlace': `Sales en el puesto ${options?.position}`,
      'bookings:participation.schedulePlaceWith': `Sales en el puesto ${options?.position} con «${options?.title}»`,
      'bookings:participation.schedulePlaceMore': `en el ${options?.position} con «${options?.title}»`,
      'bookings:participation.schedulePlaceAnd': ` y ${options?.last}`,
      'eventos:participation.acts.number': `Número ${options?.number}`,
    })[key] ?? key;

  const row = (number: number, title: string | null, position: number | null) => ({
    id: `a${number}`,
    number,
    title,
    status: 'approved' as const,
    schedule_position: position,
  });

  it('says nothing while unpublished', () => {
    expect(schedulePlaceText([row(1, 'Raíces', null)], es)).toBe('');
    expect(schedulePlaceText(undefined, es)).toBe('');
  });

  it('gives the position of a single act', () => {
    expect(schedulePlaceText([row(1, 'Raíces', 5)], es)).toBe('Sales en el puesto 5');
  });

  it('names each act in order when there are several', () => {
    expect(schedulePlaceText([row(1, 'Vuelo', 6), row(2, 'Raíces', 2)], es)).toBe(
      'Sales en el puesto 2 con «Raíces» y en el 6 con «Vuelo»',
    );
    expect(schedulePlaceText([row(1, 'A', 1), row(2, null, 3), row(3, 'C', 7)], es)).toBe(
      'Sales en el puesto 1 con «A», en el 3 con «Número 2» y en el 7 con «C»',
    );
    expect(schedulePlaceText([row(1, 'A', 4), row(2, 'B', null)], es)).toBe('Sales en el puesto 4 con «A»');
  });
});
