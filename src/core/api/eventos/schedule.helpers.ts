import type { MyActRow } from './participation.models';
import type {
  EventSchedule,
  ScheduleAct,
  ScheduleItem,
  ScheduleProgress,
  ScheduleSavePayload,
  ScheduleStage,
} from './schedule.models';

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** One row of the schedule being edited: an act, or a row that is not an act with its title. */
export interface ScheduleDraftRow {
  /** Stable key for React and for moving rows. */
  key: string;
  /** The saved row's id (null for a new row): sent for rows that are not acts so they keep their stage state. */
  itemId: string | null;
  act: ScheduleAct | null;
  title: string;
  /** "HH:MM" or "" (the time input's value). */
  time: string;
}

let draftSeq = 0;

function nextKey(): string {
  draftSeq += 1;

  return `row-${draftSeq}`;
}

/** The saved rows, ready to edit. */
export function draftFromSchedule(schedule: EventSchedule): Array<ScheduleDraftRow> {
  return schedule.items.map(item => ({
    key: item.id,
    itemId: item.id,
    act: item.act,
    title: item.title ?? '',
    time: item.approx_time ? item.approx_time.slice(0, 5) : '',
  }));
}

export function draftActRow(act: ScheduleAct): ScheduleDraftRow {
  return { key: nextKey(), itemId: null, act, title: '', time: '' };
}

export function draftBreakRow(): ScheduleDraftRow {
  return { key: nextKey(), itemId: null, act: null, title: '', time: '' };
}

/**
 * The position shown next to each row while editing, before saving: acts on stage only, from 1. The saved
 * positions (and the warnings) come from the API, which owns the rule; this only previews the new order.
 */
export function draftPositions(rows: Array<ScheduleDraftRow>): Array<number | null> {
  let position = 0;

  return rows.map(row => {
    if (!row.act?.on_stage) return null;

    position += 1;

    return position;
  });
}

export function toSavePayload(rows: Array<ScheduleDraftRow>): ScheduleSavePayload {
  return {
    items: rows.map(row => {
      const approx_time = row.time || null;

      if (row.act) return { act_id: row.act.act_id, approx_time };

      return row.itemId
        ? { id: row.itemId, title: row.title.trim(), approx_time }
        : { title: row.title.trim(), approx_time };
    }),
  };
}

/** Index of the first row that is not an act and has no title (the API refuses it), or -1. */
export function firstUntitledRow(rows: Array<ScheduleDraftRow>): number {
  return rows.findIndex(row => !row.act && !row.title.trim());
}

/** The approved acts not in the draft yet («Sin ubicar»), in the API's order. */
export function unplacedActs(schedule: EventSchedule, rows: Array<ScheduleDraftRow>): Array<ScheduleAct> {
  const placed = new Set(rows.flatMap(row => (row.act ? [row.act.act_id] : [])));
  const known = new Map<string, ScheduleAct>();

  [...schedule.items.flatMap(item => (item.act ? [item.act] : [])), ...schedule.unplaced].forEach(act =>
    known.set(act.act_id, act),
  );

  // An act saved in the schedule and taken out of the draft goes back to «Sin ubicar» only while it can be added.
  return [...known.values()].filter(act => act.on_stage && !placed.has(act.act_id));
}

/** "15:30:00" → "3:30 p. m.". */
export function clockLabel(time: string | null): string {
  if (!time) return '';

  const [hours, minutes] = time.split(':').map(Number);
  const suffix = hours >= 12 ? 'p. m.' : 'a. m.';

  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

/**
 * The rows the tablet walks through: every row but the acts no longer approved, as the latest progress says (an act
 * can stop being approved during the show without the order changing).
 */
export function tabletRows(schedule: EventSchedule): Array<ScheduleItem> {
  const walked = new Set(schedule.progress.items.filter(item => item.walked).map(item => item.item_id));

  return schedule.items.filter(item => walked.has(item.id));
}

/** The schedule with the latest progress (every row's stage, from a tap or a poll). */
export function withProgress(schedule: EventSchedule, progress: ScheduleProgress): EventSchedule {
  const stages = new Map(progress.items.map(item => [item.item_id, item.stage]));

  return {
    ...schedule,
    progress,
    items: schedule.items.map(item => ({ ...item, stage: stages.get(item.id) ?? item.stage })),
  };
}

/** "Completada · 4:12 p. m." (time in Bogotá) for a row that is not pending; "" while pending. */
export function stageLabel(stage: ScheduleStage | undefined, t: Translate): string {
  if (!stage || stage.status === 'pending') return '';

  const status = t(`eventos:schedule.progress.status.${stage.status}`);

  if (!stage.changed_at) return status;

  const time = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(stage.changed_at));

  return t('eventos:schedule.progress.statusAt', { status, time });
}

/** «Copiar para redes»: the acts with a position, in order, without times nor rows that are not acts. */
export function scheduleCopyText(heading: string, schedule: EventSchedule, t: Translate): string {
  const lines = schedule.items.flatMap(item =>
    item.act && item.position !== null
      ? [
          t('eventos:schedule.copyLine', {
            position: item.position,
            title: item.act.title ?? t('eventos:schedule.untitledAct'),
            performer: item.act.performer_name,
          }),
        ]
      : [],
  );

  return [heading, ...lines].join('\n');
}

/**
 * «Sales en el puesto N» in Mis reservas, from the acts' published positions. With several acts each one is
 * named: «Sales en el puesto 2 con «Raíces» y en el 6 con «Vuelo»». Empty when nothing is published.
 */
export function schedulePlaceText(acts: Array<MyActRow> | undefined, t: Translate): string {
  const placed = (acts ?? [])
    .filter((act): act is MyActRow & { schedule_position: number } => typeof act.schedule_position === 'number')
    .sort((a, b) => a.schedule_position - b.schedule_position);

  if (placed.length === 0) return '';

  if ((acts ?? []).length === 1)
    return t('bookings:participation.schedulePlace', { position: placed[0].schedule_position });

  const name = (act: MyActRow) => act.title ?? t('eventos:participation.acts.number', { number: act.number });
  const [first, ...rest] = placed;
  const parts = rest.map(act =>
    t('bookings:participation.schedulePlaceMore', { position: act.schedule_position, title: name(act) }),
  );
  const head = t('bookings:participation.schedulePlaceWith', { position: first.schedule_position, title: name(first) });

  if (parts.length === 0) return head;

  const last = parts.pop() ?? '';

  return [head, ...parts].join(', ') + t('bookings:participation.schedulePlaceAnd', { last });
}
