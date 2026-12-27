import { HttpClient } from 'polpo-http-client';

import { DansshipAPIError } from '@core/api';

import type {
  CancelRequestPayload,
  RentalBooking,
  RentalBookingPayload,
  RentalFreeDay,
  RentalFreeTimesPayload,
  RentalQuote,
  RentalQuotePayload,
  RentalSpaces,
  StudioRentalRoomOption,
} from './studio-rental.models';

export class StudioRentalAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async getSpaces() {
    return this.httpClient.callNoError<RentalSpaces>({ path: '/studio-rentals/spaces', method: 'GET' });
  }

  async getFreeTimes(payload: RentalFreeTimesPayload) {
    return this.httpClient.callNoError<Array<RentalFreeDay>, RentalFreeTimesPayload>({
      path: '/studio-rentals/free-times',
      method: 'POST',
      data: payload,
    });
  }

  async quote(payload: RentalQuotePayload) {
    return this.httpClient.callNoError<RentalQuote, RentalQuotePayload>({
      path: '/studio-rentals/quote',
      method: 'POST',
      data: payload,
    });
  }

  async createBooking(payload: RentalBookingPayload) {
    return this.httpClient.callNoError<RentalBooking, RentalBookingPayload>({
      path: '/studio-rentals/bookings',
      method: 'POST',
      data: payload,
    });
  }

  async getMyBookings() {
    return this.httpClient.callNoError<Array<RentalBooking>>({ path: '/studio-rentals/bookings/me', method: 'GET' });
  }

  async getBooking(id: string) {
    return this.httpClient.callNoError<RentalBooking>({ path: `/studio-rentals/bookings/${id}`, method: 'GET' });
  }

  async getRooms() {
    return this.httpClient.callNoError<Array<StudioRentalRoomOption>>({
      path: '/studio-rentals/rooms',
      method: 'GET',
    });
  }

  async cancelRequest(id: string, payload: CancelRequestPayload = {}) {
    return this.httpClient.callNoError<unknown, CancelRequestPayload>({
      path: `/studio-rentals/requests/${id}/cancel`,
      method: 'POST',
      data: payload,
    });
  }
}
