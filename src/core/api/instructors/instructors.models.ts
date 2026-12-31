import { type StudentClassLevelItem } from '../class-levels/class-levels.models';

export const INDEX_TO_DAY: Record<number, AvailabilityApiItem['day_of_week']> = {
  0: 'monday',
  1: 'tuesday',
  2: 'wednesday',
  3: 'thursday',
  4: 'friday',
  5: 'saturday',
  6: 'sunday',
};

export const DAY_TO_INDEX: Record<AvailabilityApiItem['day_of_week'], number> = {
  monday: 0,
  tuesday: 1,
  wednesday: 2,
  thursday: 3,
  friday: 4,
  saturday: 5,
  sunday: 6,
};

export interface InstructorProfile {
  id: string;
  user_id: string;
  bio?: string | null;
  photo_url?: string | null;
  contact_info?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface CreateInstructorProfilePayload {
  bio?: string | null;
  photo_url?: string | null;
  contact_info?: string | null;
}

export type UpdateInstructorProfilePayload = Partial<CreateInstructorProfilePayload>;

export interface InstructorOperationalProfile {
  instagram: string | null;
  availability: Array<{
    day_of_week: AvailabilityApiItem['day_of_week'];
    start_time: string;
    end_time: string;
  }>;
  disciplines: Array<{
    discipline_name: string;
    years_experience: number;
  }>;
}

export type UpdateInstructorOperationalProfilePayload = {
  instagram: string;
  availability: InstructorOperationalProfile['availability'];
  disciplines: InstructorOperationalProfile['disciplines'];
};

export interface AvailabilitySlot {
  // 0 = Monday, 6 = Sunday (normalized for UI)
  day_of_week: number;
  // 'HH:MM:SS'
  start_time: string;
  // 'HH:MM:SS'
  end_time: string;
}

export interface InstructorAvailability {
  slots: Array<AvailabilitySlot>;
}

export interface UpdateAvailabilityPayload {
  slots: Array<AvailabilitySlot>;
}

export interface AvailabilityApiItem {
  id: string;
  instructor_id: string;
  day_of_week: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
  start_time: string;
  end_time: string;
  created_at: string;
}

export interface RosterStudent {
  // Booking ID
  id: string;
  user_id: string;
  user_name?: string;
  user_full_name?: string;
  user_email?: string;
  class_level?: 'beginner' | 'intermediate' | 'advanced' | null;
  status: 'active' | 'attended' | 'no_show' | 'cancelled';
  created_at: string;
  /** Admin roster only. */
  cancelled_at?: string | null;
  is_instructor_benefit?: boolean;
  is_two_for_one?: boolean;
  /** Celebrates on the class's Bogotá day (ADR-075). The birth date itself is never sent. */
  has_birthday_on_class_day?: boolean;
  /** This class is their Nth, when N is a medal (ADR-086). */
  class_milestone?: number | null;
}

export interface ClassRosterResponse {
  class_id: string;
  enrolled: Array<RosterStudent>;
  capacity: number;
  start_time?: string;
  /** Registering attendance will reactivate this cancelled class, whoever cancelled it (ADR-024). */
  will_reopen_cancelled_class?: boolean;
  /** Current cancellation of the class; null when it is not cancelled. Admin roster only. */
  cancellation?: ClassCancellation | null;
  /** Cancellations and reactivations, oldest first. Admin roster only. */
  history?: Array<ClassHistoryEntry>;
  instructor_payment_document_issued?: boolean;
  /** The issued cuenta covers the class's day but not the class: it was cancelled when the cuenta was issued. */
  instructor_payment_document_excludes_class?: boolean;
  refundable_count?: number;
  /** People with an active seat alert on the class, oldest first (ADR-077). Admin roster only. */
  waiting_for_seat?: Array<ClassSeatAlertWaiting>;
}

export interface ClassSeatAlertWaiting {
  user_id: string;
  full_name: string | null;
  /** The guardian's for a minor. */
  email: string | null;
  /** Set only for a minor. */
  guardian_name: string | null;
  class_level: RosterStudent['class_level'];
  activated_at: string;
}

export interface ClassCancellation {
  cancelled_at: string;
  /** No person cancelled it (nightly empty-class job or instructor confirmation rule). */
  by_system: boolean;
  cancelled_by_name?: string | null;
  note?: string | null;
}

export interface ClassHistoryEntry {
  kind: 'cancelled' | 'reactivated';
  occurred_at: string;
  by_system: boolean;
  /** Who cancelled it, or who registered the attendance that reactivated it. */
  actor_name?: string | null;
  /** Reactivations only: whose attendance reactivated the class. */
  attendee_name?: string | null;
  /** Cancellations only. */
  note?: string | null;
  /** Cancellations only: a past class cancelled without giving the class back (ADR-012, 2026-12-16). */
  credits_withheld?: boolean;
}

export interface InstructorStudentProfile {
  user_id: string;
  full_name: string;
  goals: Array<string>;
  disciplines: Array<string>;
  current_level: string | null;
  class_levels?: Array<StudentClassLevelItem>;
}

export interface InstructorUserSearchResult {
  id: string;
  email: string;
  name?: string | null;
}

export interface ManualAddStudentPayload {
  user_id: string;
}

export interface AdminInstructorListItem {
  id: string | null;
  user_id: string;
  email: string;
  full_name?: string;
}

export interface InstructorInvitePayload {
  is_substitute: boolean;
}

export interface InstructorInviteResponse {
  invited: boolean;
  activation_link: string;
}

export interface InstructorDeactivateResponse {
  user_id: string;
}

export interface InstructorReactivateResponse {
  reactivated: boolean;
}

export interface InstructorConvertToRegularResponse {
  converted: boolean;
}

export interface AcceptInstructorInvitePayload {
  token: string;
}

export interface AcceptInstructorInviteResponse {
  accepted?: boolean;
  email: string;
  message?: string;
}

export type InstructorCertificationContentType = 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';

export const InstructorCertificationContentTypes: Array<InstructorCertificationContentType> = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];

export interface InstructorCertificationUploadRequest {
  content_type: InstructorCertificationContentType;
}

export interface InstructorCertificationPresignedUpload {
  upload_url: string;
  file_key: string;
}

export interface InstructorCertification {
  id: string;
  instructor_profile_id: string;
  title: string;
  issuer: string;
  file_key: string;
  issue_date?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateInstructorCertificationPayload {
  title: string;
  issuer: string;
  file_key: string;
  issue_date?: string | null;
}
