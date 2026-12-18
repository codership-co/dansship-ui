import { HttpClient } from 'polpo-http-client';

import { DansshipAPIError } from '@core/api';

import type {
  BookClassPayload,
  BookClassResponse,
  Booking,
  BookingCancelPayload,
  ClassBookingEligibilityResponse,
  GetMyBookingsParams,
  MarkAttendancePayload,
  MyBookingsPage,
} from './bookings.models';

export class BookingsAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async getMyBookings(params: GetMyBookingsParams = { scope: 'upcoming' }) {
    return this.httpClient.callNoError<MyBookingsPage>({
      path: '/bookings/me',
      method: 'GET',
      params,
    });
  }

  /**
   * Whether the attendee's plans (a minor's guardian's) can pay for this class,
   * and why not. The class itself (full, past, cancelled) comes from the class data.
   */
  async getClassEligibility(scheduledClassId: string, attendeeUserId?: string | null) {
    return this.httpClient.callNoError<ClassBookingEligibilityResponse>({
      path: '/bookings/eligibility',
      method: 'GET',
      params: {
        scheduled_class_id: scheduledClassId,
        ...(attendeeUserId ? { attendee_user_id: attendeeUserId } : {}),
      },
    });
  }

  async bookClass(payload: BookClassPayload) {
    return this.httpClient.callNoError<BookClassResponse, BookClassPayload>({
      path: '/bookings',
      method: 'POST',
      data: payload,
    });
  }

  async cancelBooking(id: string, payload: BookingCancelPayload = {}) {
    return this.httpClient.callNoError<Booking, BookingCancelPayload>({
      path: `/bookings/${id}/cancel`,
      method: 'PUT',
      data: payload,
    });
  }

  async markAttendance(bookingId: string, payload: MarkAttendancePayload) {
    return this.httpClient.callNoError({
      path: `/bookings/${bookingId}/attendance`,
      method: 'PUT',
      data: payload,
    });
  }
}
