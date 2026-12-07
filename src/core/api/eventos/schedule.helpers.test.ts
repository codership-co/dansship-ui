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
  stageLabel,
  tabletRows,
  toSavePayload,
  unplacedActs,
  withProgress,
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

const PENDING = { status: 'pending', changed_at: null, changed_by_name: null } as const;

function progressOf(items: EventSchedule['items'], onStage: string | null = null, next: string | null = null) {
  return {
    event_id: 'e1',
    updated_at: null,
    on_stage_item_id: onStage,
    next_item_id: next,
    items: items.map(item => ({ item_id: item.id, walked: !item.act || item.act.on_stage, stage: item.stage })),
    counts: { done: 0, skipped: 0, total: items.filter(item => !item.act || item.act.on_stage).length },
  };
}

const scheduleBase: Omit<EventSchedule, 'progress'> = {
  event_id: 'e1',
  published: false,
  published_at: null,
  updated_at: null,
  items: [
    {
      id: 'i1',
      kind: 'break',
      position: null,
      title: 'Bienvenida',
      approx_time: '15:30:00',
      act: null,
      stage: PENDING,
    },
    { id: 'i2', kind: 'act', position: 1, title: null, approx_time: null, act: act('a'), stage: PENDING },
    { id: 'i3', kind: 'act', position: null, title: null, approx_time: null, act: off, stage: PENDING },
    { id: 'i4', kind: 'act', position: 2, title: null, approx_time: '16:05:00', act: act('c'), stage: PENDING },
  ],
  unplaced: [act('d')],
  warnings: [],
  counts: { acts: 2, breaks: 1, without_track: 0 },
};

const schedule: EventSchedule = { ...scheduleBase, progress: progressOf(scheduleBase.items) };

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
        { id: 'i1', title: 'Bienvenida', approx_time: '15:30' },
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

describe('schedule progress', () => {
  it('sends the id of a saved row that is not an act, and none for a new one', () => {
    const rows = [...draftFromSchedule(schedule), draftBreakRow()];

    rows[4] = { ...rows[4], title: 'Rifa' };

    expect(toSavePayload(rows).items[0]).toEqual({ id: 'i1', title: 'Bienvenida', approx_time: '15:30' });
    expect(toSavePayload(rows).items[4]).toEqual({ title: 'Rifa', approx_time: null });
  });

  it('merges the latest progress into the rows', () => {
    const done = { status: 'done' as const, changed_at: '2026-12-12T20:31:00Z', changed_by_name: 'Laura' };
    const progress = {
      ...schedule.progress,
      on_stage_item_id: 'i2',
      items: schedule.progress.items.map(item => (item.item_id === 'i1' ? { ...item, stage: done } : item)),
    };

    const merged = withProgress(schedule, progress);

    expect(merged.progress.on_stage_item_id).toBe('i2');
    expect(merged.items.map(item => item.stage.status)).toEqual(['done', 'pending', 'pending', 'pending']);
  });

  it('labels the state with its time in Bogotá, and nothing while pending', () => {
    expect(stageLabel({ status: 'pending', changed_at: null, changed_by_name: null }, t)).toBe('');
    expect(stageLabel({ status: 'skipped', changed_at: null, changed_by_name: null }, t)).toBe(
      'eventos:schedule.progress.status.skipped',
    );
    expect(stageLabel({ status: 'done', changed_at: '2026-12-12T21:12:00Z', changed_by_name: 'Laura' }, t)).toMatch(
      /^eventos:schedule\.progress\.statusAt\{"status":"eventos:schedule\.progress\.status\.done","time":"4:12/,
    );
  });
});
