import type { RosterStudent, EventRosterEntry } from '@core/api';

export function rosterStudentName(student: RosterStudent, fallback = '-') {
  return student.user_full_name || student.user_name || student.user_email || fallback;
}

export function splitRosterAttendees(enrolled: Array<RosterStudent>) {
  const students: Array<RosterStudent> = [];
  const instructorAttendees: Array<RosterStudent> = [];

  for (const attendee of enrolled) {
    if (attendee.is_instructor_benefit) {
      instructorAttendees.push(attendee);
    } else {
      students.push(attendee);
    }
  }

  return { students, instructorAttendees };
}

/**
 * The bookings that hold a seat, and those that were cancelled. Whoever cancelled and booked again
 * counts only as active, and appears once however many times they cancelled.
 */
export function splitCancelledBookings(enrolled: Array<RosterStudent>) {
  const active = enrolled.filter(booking => booking.status !== 'cancelled');
  const seen = new Set(active.map(booking => booking.user_id));
  const cancelled = enrolled
    .filter(booking => booking.status === 'cancelled')
    .sort((first, second) => (second.cancelled_at ?? '').localeCompare(first.cancelled_at ?? ''))
    .filter(booking => !seen.has(booking.user_id) && seen.add(booking.user_id));

  return { active, cancelled };
}

/** Students with a booking; the API also sends the cancelled ones, which hold no seat. */
export function countEnrolled(students: Array<RosterStudent>) {
  return students.filter(student => student.status !== 'cancelled').length;
}

export interface EventRosterGroup {
  purchaseId: string;
  members: Array<EventRosterEntry>;
}

export function groupEventRosterByPurchase(rows: Array<EventRosterEntry>): Array<EventRosterGroup> {
  const order: Array<string> = [];
  const membersByPurchase = new Map<string, Array<EventRosterEntry>>();

  for (const row of rows) {
    const existing = membersByPurchase.get(row.purchase_id);

    if (existing) {
      existing.push(row);

      continue;
    }

    membersByPurchase.set(row.purchase_id, [row]);
    order.push(row.purchase_id);
  }

  return order.map(purchaseId => ({
    purchaseId,
    members: membersByPurchase.get(purchaseId) ?? [],
  }));
}
