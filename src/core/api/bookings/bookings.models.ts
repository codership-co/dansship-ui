import type { ScheduledClass } from '../schedules/schedules.models';

export type BookingStatus = 'active' | 'cancelled' | 'attended' | 'no_show';

export type MyBookingsScope = 'upcoming' | 'history';

export interface BookingRecovery {
  recoverable: boolean;
  unit_price: number | null;
  deadline: string | null;
  /** The lost booking is in a recovery payment: pending or approved. */
  recovery_status: 'pending' | 'approved' | null;
  booked_with_recovered_credit: boolean;
  /** Active booking: what recovering it would cost if it is cancelled late. */
  late_cancel_recovery_price: number | null;
  recovery_window_days: number | null;
}

export interface Booking {
  id: string;
  user_id: string;
  scheduled_class_id: string;
  status: BookingStatus;
  created_at: string;
  cancelled_at?: string | null;
  cancellation_reason?: string | null;
  credit_restored?: boolean | null;
  would_restore_credit?: boolean | null;
  /** Points for telling us, when cancelling now would lose the class (ADR-086). */
  late_cancel_points?: number | null;
  subscription_id?: string | null;
  plan_name?: string | null;
  is_cancellable?: boolean;
  is_instructor_benefit?: boolean;
  is_two_for_one?: boolean;
  /** How the class was paid. */
  booking_origin?: 'plan' | 'first_free_class' | 'gift' | 'two_for_one' | 'lent_plan' | null;
  /** Only in the admin listing. */
  gift_reason?: string | null;
  gifted_by_name?: string | null;
  /** Only in the admin listing: whose plan paid a lent class (ADR-078). */
  lender_name?: string | null;
  attendee_name?: string | null;
  booked_by_user_id?: string | null;
  recovery?: BookingRecovery | null;

  scheduled_class?: ScheduledClass;
}

export interface MyBooking extends Booking {
  scheduled_class: ScheduledClass;
}

/** A class of my plan that someone else used (ADR-078). */
export interface LentClass {
  booking_id: string;
  borrower_name: string | null;
  class_name: string | null;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  credit_restored: boolean;
}

export interface GetMyBookingsParams {
  scope: MyBookingsScope;
  limit?: number;
  offset?: number;
  attendee_user_id?: string;
}

export interface MyBookingsPage {
  items: Array<MyBooking>;
  total: number;
  limit: number;
  offset: number;
}

export interface BookClassPayload {
  scheduled_class_id: string;
  companion_email?: string | null;
  /** 2x1 companion from the family: the requester or one of their minors. Send it or `companion_email`. */
  companion_user_id?: string;
  attendee_user_id?: string;
}

export interface CompanionBookingError {
  error_code: string;
  message: string;
}

export interface BookClassResponse {
  booking: Booking;
  companion_booking?: Booking | null;
  companion_error?: CompanionBookingError | null;
}

export interface BookingCancelPayload {
  cancellation_reason?: string;
}

export interface ClassCreditRefundSkip {
  booking_id: string;
  user_id: string;
  reason: string;
}

export interface ClassCreditRefundResult {
  refund_id: string;
  restored_count: number;
  skipped: Array<ClassCreditRefundSkip>;
}

export interface ClassCreditRefundPayload {
  reason: string;
}

export interface AdminReimburseCreditPayload {
  reason?: string;
}

export interface AdminBookClassPayload extends BookClassPayload {
  user_id: string;
  reason?: string;
  as_attended?: boolean;
  /** Confirms booking into a full class. */
  allow_over_capacity?: boolean;
}

export interface AdminBookingUser {
  id: string;
  email: string;
  is_active?: boolean;
}

export interface PublishedClass extends ScheduledClass {
  user_booking_status?: BookingStatus | null;
  user_booking_id?: string | null;
  user_booking_is_cancellable?: boolean | null;
  user_booking_would_restore_credit?: boolean | null;
  user_booking_origin?: Booking['booking_origin'];
  two_for_one_eligible?: boolean;
  /** Full and still in time to ask for the seat email. The same for everyone (ADR-077). */
  seat_alert_available?: boolean;
  /** Full, but the signed-in person can still book it: their plan takes no student seat (ADR-039). */
  user_can_book_when_full?: boolean;
}

/** An active «Notificarme» of the requester or of a minor in their care (ADR-077). */
export interface ClassSeatAlert {
  scheduled_class_id: string;
  attendee_user_id: string;
  activated_at: string;
}

export interface MarkAttendancePayload {
  status: 'attended' | 'no_show';
  /** Kept in the booking audit log; admin corrections only. */
  reason?: string;
}

/** `status` of `GET /bookings/eligibility` (ADR-004 addendum 2026-12-18). */
export type ClassBookingEligibilityStatus =
  | 'bookable'
  | 'trial'
  | 'no_plan'
  | 'not_covered'
  | 'not_started'
  | 'expires_before'
  | 'no_classes'
  | 'frozen'
  | 'freeze_scheduled';

export interface ClassBookingEligibilityResponse {
  status: ClassBookingEligibilityStatus;
  /** The plan's start (not_started), its expiration (expires_before) or the return from a freeze. */
  date: string | null;
  /** False when the paying plan books even a full class (instructor benefit, ADR-039). */
  takes_seat?: boolean;
}
