/** The running order of an event with acts («Cronograma», ADR-064 addenda 2026-12-06). Contract: dansship-api docs/event-schedule-api.md. */

import type { SignupAnswerValue } from './participation.models';

export interface ScheduleAnswer {
  key: string;
  label: string;
  kind: string;
  value: SignupAnswerValue;
  /** The team's rewrite (e.g. the announcement): shown instead of `value` when set. */
  admin_copy: string | null;
}

export interface ScheduleMember {
  name: string;
  is_minor: boolean;
}

export interface ScheduleAct {
  act_id: string;
  signup_id: string;
  participant_type_name: string;
  title: string | null;
  /** The group's name, else the signer. */
  performer_name: string;
  signer_name: string;
  members: Array<ScheduleMember>;
  status: 'in_review' | 'approved' | 'not_approved';
  /** Approved and its signup still holds a place. */
  on_stage: boolean;
  has_track: boolean;
  list_answers: Array<ScheduleAnswer>;
  answers: Array<ScheduleAnswer>;
}

/** Where the show is on a row (admins only): at most one row is on stage. */
export type StageStatus = 'pending' | 'on_stage' | 'done' | 'skipped';

export interface ScheduleStage {
  status: StageStatus;
  /** When and who last set it; null while pending. */
  changed_at: string | null;
  changed_by_name: string | null;
}

export interface ScheduleItem {
  id: string;
  kind: 'act' | 'break';
  /** The number artists see; null for rows that are not acts and acts no longer approved. */
  position: number | null;
  title: string | null;
  /** "HH:MM:SS", time of day in Bogotá. */
  approx_time: string | null;
  act: ScheduleAct | null;
  stage: ScheduleStage;
}

export type ScheduleWarningCode = 'consecutive_person' | 'act_not_approved';

export interface ScheduleWarning {
  code: ScheduleWarningCode;
  item_ids: Array<string>;
  positions: Array<number>;
  person_name: string | null;
  act_title: string | null;
}

export interface EventSchedule {
  event_id: string;
  published: boolean;
  published_at: string | null;
  updated_at: string | null;
  items: Array<ScheduleItem>;
  unplaced: Array<ScheduleAct>;
  warnings: Array<ScheduleWarning>;
  counts: { acts: number; breaks: number; without_track: number };
  progress: ScheduleProgress;
}

/** Where the show is, polled by every admin screen. A new `updated_at` means the order changed: load the schedule again. */
export interface ScheduleProgress {
  event_id: string;
  updated_at: string | null;
  /** Null before the show starts and once it ended. */
  on_stage_item_id: string | null;
  /** What «Siguiente» puts on stage («Sigue»); null when no row is pending. */
  next_item_id: string | null;
  /** `walked`: false for an act no longer on stage (the show skips over it). */
  items: Array<{ item_id: string; walked: boolean; stage: ScheduleStage }>;
  /** Over the walked rows. */
  counts: { done: number; skipped: number; total: number };
}

export type ScheduleProgressAction = 'next' | 'skip' | 'previous' | 'go';

export interface ScheduleProgressMove {
  action: ScheduleProgressAction;
  /** The row this screen shows on stage; if another admin moved the show since, the API refuses (409). */
  expected_item_id: string | null;
  /** The row, for `go`. */
  item_id?: string | null;
}

export interface ScheduleSavePayload {
  /** `id`: the saved row that is not an act, so it keeps its stage state (an act is known by `act_id`). */
  items: Array<{ id?: string; act_id?: string; title?: string; approx_time?: string | null }>;
}

export interface ScheduleMusic {
  expires_in: number;
  items: Array<{ download_name: string; view_url: string }>;
  missing: Array<{ position: number; title: string | null; performer_name: string }>;
}
