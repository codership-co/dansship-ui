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

export interface ScheduleItem {
  id: string;
  kind: 'act' | 'break';
  /** The number artists see; null for rows that are not acts and acts no longer approved. */
  position: number | null;
  title: string | null;
  /** "HH:MM:SS", time of day in Bogotá. */
  approx_time: string | null;
  act: ScheduleAct | null;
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
}

export interface ScheduleSavePayload {
  items: Array<{ act_id?: string; title?: string; approx_time?: string | null }>;
}

export interface ScheduleMusic {
  expires_in: number;
  items: Array<{ download_name: string; view_url: string }>;
  missing: Array<{ position: number; title: string | null; performer_name: string }>;
}
