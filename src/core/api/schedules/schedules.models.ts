import type { ImageSizes } from '../common/common.models';

export type ScheduleStatus = 'draft' | 'published' | 'archived';

export interface ScheduledClass {
  id: string;
  schedule_week_id: string;
  class_definition_id: string;
  room_id: string;
  instructor_id: string | null;
  start_time: string;
  end_time: string;
  capacity: number;
  enrolled_count: number;
  is_cancelled?: boolean;
  two_for_one_eligible?: boolean;
  cancellation_note?: string | null;
  cancelled_at?: string | null;
  cancelled_by_user_id?: string | null;

  class_definition?: {
    id: string;
    name: string;
    description?: string | null;
    duration_minutes: number;
    level?: string | null;
  };
  room?: { id: string; name: string; image_url?: string | null; image_sizes?: ImageSizes | null };
  instructor?: {
    id: string;
    user_id: string;
    /** Only the admin endpoints send the email and the legal name. */
    email?: string;
    full_name?: string;
    public_name: string;
    photo_url?: string | null;
    photo_sizes?: ImageSizes | null;
  } | null;
  has_active_bookings?: boolean;
}

export type InstructorClassStatus = 'upcoming' | 'taught' | 'cancelled' | 'no_students';

export interface InstructorClassItem {
  id: string;
  class_name: string;
  room_name: string;
  start_time: string;
  end_time: string;
  status: InstructorClassStatus;
  cancellation_reason: string | null;
}

export interface GetInstructorClassesPayload {
  status?: InstructorClassStatus;
  /** Bogotá calendar days (yyyy-MM-dd), both inclusive. */
  from?: string;
  to?: string;
  limit: number;
  offset: number;
}

export interface InstructorClassesPage {
  items: Array<InstructorClassItem>;
  total: number;
  limit: number;
  offset: number;
}

export interface ScheduleWeek {
  id: string;
  week_start_date: string;
  status: ScheduleStatus;
  created_at: string;
  /** Set only for a week generated from a template (ADR-092). */
  generation_source?: 'automatic' | 'manual' | null;
  generated_template_name?: string | null;
  generated_at?: string | null;
  classes?: Array<ScheduledClass>;
  /** Only the week detail sends them. */
  pending_classes?: Array<PendingClass>;
}

export type PendingClassReason =
  | 'room_rented'
  | 'room_internal_use'
  | 'room_event'
  | 'room_class'
  | 'room_blocked'
  | 'class_inactive'
  | 'room_inactive';

/** A class of the template that the generated draft could not create. */
export interface PendingClass extends Pick<
  ScheduledClass,
  | 'id'
  | 'class_definition_id'
  | 'room_id'
  | 'instructor_id'
  | 'start_time'
  | 'end_time'
  | 'capacity'
  | 'class_definition'
  | 'room'
  | 'instructor'
> {
  reason: PendingClassReason;
}

export interface GenerateWeekPayload {
  /** The Monday (yyyy-MM-dd). */
  week_start_date: string;
  template_id: string;
  /** Confirms that the current draft and its manual changes are lost. */
  replace_draft: boolean;
}

export type AgendaEventType =
  'studio_class' | 'space_rental_external' | 'internal_reserved_use' | 'blocked_space' | 'workshop';

export interface AgendaEvent {
  event_type: AgendaEventType;
  source_id: string;
  room_id: string;
  start_time: string;
  end_time: string;
  status?: string | null;
  metadata: Record<string, string>;
}

export interface GetWeeksPayload {
  status?: string;
  start_date?: string;
  end_date?: string;
}

export interface GetAgendaEventsPayload {
  start_at: string;
  end_at: string;
  room_id?: string;
}

export interface AddClassPayload {
  class_definition_id: string;
  room_id: string;
  instructor_id?: string | null;
  start_time: string;
  end_time: string;
  capacity?: number;
  /** The pending class this one resolves: it leaves the list with the creation. */
  pending_class_id?: string;
}

export interface UpdateClassPayload extends Partial<AddClassPayload> {}

export interface EditPublishedClassPayload {
  class_definition_id?: string;
  room_id?: string;
  instructor_id?: string | null;
  start_time?: string;
  end_time?: string;
  capacity?: number;
}

export interface CancelPublishedClassPayload {
  cancellation_note?: string | null;
  /** False only for a class that already started: no class back, no email (ADR-012, 2026-12-16). */
  return_class_credits?: boolean;
}

export interface UpcomingWeekResponse<TClass = ScheduledClass> {
  requested_week_start: string;
  resolved_week_start: string;
  jumped: boolean;
  classes: Array<TClass>;
  /** Colombia calendar day (YYYY-MM-DD) of the next bookable class. */
  focus_day: string | null;
}

/** A weekday (ISO: 1 is Monday) and Bogotá time in which a class is usually given (ADR-080). */
export interface UsualSlot {
  weekday: number;
  start_time: string;
}

export interface ClassFinderClass {
  id: string;
  name: string;
  next_start_time: string | null;
  usual_slots: Array<UsualSlot>;
}

/** Classes of one type; null id and name hold the classes without a type. */
export interface ClassFinderGroup {
  id: string | null;
  name: string | null;
  classes: Array<ClassFinderClass>;
}

export interface ClassFinderResponse {
  groups: Array<ClassFinderGroup>;
}
