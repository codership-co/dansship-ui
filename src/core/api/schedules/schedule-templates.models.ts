import type { ScheduledClass } from './schedules.models';

export interface ScheduleTemplateSummary {
  id: string;
  name: string;
  is_active: boolean;
  class_count: number;
  updated_at: string;
}

export interface ScheduleTemplateClassPayload {
  /** ISO: 1 is Monday. */
  weekday: number;
  /** Bogotá wall times (HH:mm). */
  start_time: string;
  end_time: string;
  class_definition_id: string;
  room_id: string;
  instructor_id: string | null;
  /** Null takes the capacity of the class. */
  capacity: number | null;
}

export interface ScheduleTemplateClass
  extends ScheduleTemplateClassPayload, Pick<ScheduledClass, 'class_definition' | 'room' | 'instructor'> {
  id: string;
  capacity: number;
}

export interface ScheduleTemplate extends Omit<ScheduleTemplateSummary, 'class_count'> {
  classes: Array<ScheduleTemplateClass>;
}

export type ScheduleDayMode = 'normal' | 'holiday' | 'closed';

/** A holiday or a date the admin marked. */
export interface ScheduleSpecialDay {
  date: string;
  mode: ScheduleDayMode;
  /** The mode of the day without the admin's mark. */
  default_mode: ScheduleDayMode;
  holiday_name: string | null;
  is_custom: boolean;
  reason: string | null;
}

export interface SpecialDayPayload {
  mode: ScheduleDayMode;
  reason?: string | null;
}

/** Classes from the cutoff on move so that the cutoff becomes the first start time. */
export interface ScheduleHolidayRule {
  cutoff_time: string;
  first_start_time: string;
}
