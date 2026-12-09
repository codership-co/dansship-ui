/**
 * Daily WhatsApp confirmation schedule (ADR-048 addendum 2026-11-26). Contract:
 * `dansship-api/docs/instructor-confirmation-schedule-api.md`.
 */

export type ConfirmationDayPart = 'morning' | 'afternoon';

export type ConfirmationTiming = 'lead' | 'fixed_time';

export interface InstructorConfirmationSettings {
  morning_lead_minutes: number;
  afternoon_lead_minutes: number;
  min_students: number;
  /** Minutes before a class the instructor is asked to wait or cancel it (smaller than both leads). */
  wait_until_minutes: number;
  updated_at: string | null;
}

export type InstructorConfirmationSettingsUpdate = Omit<InstructorConfirmationSettings, 'updated_at'>;

/** One exception; `weekday` 0 = Monday … 6 = Sunday, `send_time` is Bogotá "HH:MM[:SS]". */
export interface InstructorConfirmationRuleInput {
  weekday: number;
  day_part: ConfirmationDayPart;
  timing: ConfirmationTiming;
  lead_minutes?: number | null;
  send_time?: string | null;
  days_before?: number | null;
}

export interface InstructorConfirmationRule extends InstructorConfirmationRuleInput {
  id: string;
  lead_minutes: number | null;
  send_time: string | null;
  days_before: number | null;
  updated_at: string;
}

export interface InstructorConfirmationRules {
  instructor_profile_id: string;
  /** General-rule minimum, also used by these rules to decide what to cancel. */
  min_students: number;
  rules: Array<InstructorConfirmationRule>;
}
