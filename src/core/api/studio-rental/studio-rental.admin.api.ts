import { HttpClient } from 'polpo-http-client';

import { DansshipAPIError } from '@core/api';

import type {
  AdminCancelInternalReservedUsePayload,
  AdminRental,
  AdminRentalPage,
  AdminRentalsParams,
  InternalUse,
  InternalUsePayload,
  ListAvailabilityBlocksParams,
  RentalBalanceTerm,
  RentalCatalog,
  RentalEditPayload,
  RentalPersonTerm,
  RentalRatePayload,
  RentalRequest,
  RentalSettings,
  RoomAvailabilityBlock,
  RoomAvailabilityBlockCreatePayload,
  RoomAvailabilityBlockUpdatePayload,
  SpaceGroupPayload,
} from './studio-rental.models';

const BASE = '/admin/studio-rentals';

export class StudioRentalAdminAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async getRentals({ stage, page, page_size }: AdminRentalsParams) {
    return this.httpClient.callNoError<AdminRentalPage>({
      path: `${BASE}/rentals`,
      method: 'GET',
      params: { page, page_size, ...(stage ? { stage } : {}) },
    });
  }

  async editRental(id: string, payload: RentalEditPayload) {
    return this.httpClient.callNoError<AdminRental, RentalEditPayload>({
      path: `${BASE}/rentals/${id}`,
      method: 'PATCH',
      data: payload,
    });
  }

  async cancelRental(id: string, reason: string) {
    return this.httpClient.callNoError<AdminRental, { reason: string }>({
      path: `${BASE}/rentals/${id}/cancel`,
      method: 'POST',
      data: { reason },
    });
  }

  /** `paymentId` is the payment the admin saw: a repeated request never pays the next one. */
  async registerCash(id: string, paymentId: string) {
    return this.httpClient.callNoError<AdminRental, { payment_id: string }>({
      path: `${BASE}/rentals/${id}/cash-payment`,
      method: 'POST',
      data: { payment_id: paymentId },
    });
  }

  async getPersonTerms() {
    return this.httpClient.callNoError<Array<RentalPersonTerm>>({ path: `${BASE}/person-terms`, method: 'GET' });
  }

  /** The `general` term removes the one of the person. */
  async setPersonTerm(userId: string, balanceTerm: RentalBalanceTerm) {
    return this.httpClient.callNoError<Array<RentalPersonTerm>, { balance_term: RentalBalanceTerm }>({
      path: `${BASE}/person-terms/${userId}`,
      method: 'PUT',
      data: { balance_term: balanceTerm },
    });
  }

  async getInternalUses() {
    return this.httpClient.callNoError<Array<InternalUse>>({ path: `${BASE}/internal-uses`, method: 'GET' });
  }

  async createInternalUse(payload: InternalUsePayload) {
    return this.httpClient.callNoError<InternalUse, InternalUsePayload>({
      path: `${BASE}/internal-uses`,
      method: 'POST',
      data: payload,
    });
  }

  async cancelInternalUse(id: string, payload: AdminCancelInternalReservedUsePayload = {}) {
    return this.httpClient.callNoError<RentalRequest, AdminCancelInternalReservedUsePayload>({
      path: `${BASE}/internal-reserved-uses/${id}/cancel`,
      method: 'POST',
      data: payload,
    });
  }

  async getCatalog() {
    return this.httpClient.callNoError<RentalCatalog>({ path: `${BASE}/catalog`, method: 'GET' });
  }

  async saveRate(payload: RentalRatePayload) {
    return this.httpClient.callNoError<RentalCatalog, RentalRatePayload>({
      path: `${BASE}/rates`,
      method: 'PUT',
      data: payload,
    });
  }

  async createSpaceGroup(payload: SpaceGroupPayload) {
    return this.httpClient.callNoError<unknown, SpaceGroupPayload>({
      path: `${BASE}/space-groups`,
      method: 'POST',
      data: payload,
    });
  }

  async updateSpaceGroup(id: string, payload: SpaceGroupPayload) {
    return this.httpClient.callNoError<unknown, SpaceGroupPayload>({
      path: `${BASE}/space-groups/${id}`,
      method: 'PUT',
      data: payload,
    });
  }

  async getSettings() {
    return this.httpClient.callNoError<RentalSettings>({ path: `${BASE}/settings`, method: 'GET' });
  }

  async saveSettings(payload: RentalSettings) {
    return this.httpClient.callNoError<RentalSettings, RentalSettings>({
      path: `${BASE}/settings`,
      method: 'PUT',
      data: payload,
    });
  }

  async listAvailabilityBlocks(payload: ListAvailabilityBlocksParams) {
    return this.httpClient.callNoError<Array<RoomAvailabilityBlock>>({
      path: `${BASE}/availability-blocks`,
      method: 'GET',
      params: payload,
    });
  }

  async createAvailabilityBlock(payload: RoomAvailabilityBlockCreatePayload) {
    return this.httpClient.callNoError<RoomAvailabilityBlock, RoomAvailabilityBlockCreatePayload>({
      path: `${BASE}/availability-blocks`,
      method: 'POST',
      data: payload,
    });
  }

  async updateAvailabilityBlock(id: string, payload: RoomAvailabilityBlockUpdatePayload) {
    return this.httpClient.callNoError<RoomAvailabilityBlock, RoomAvailabilityBlockUpdatePayload>({
      path: `${BASE}/availability-blocks/${id}`,
      method: 'PUT',
      data: payload,
    });
  }

  async deleteAvailabilityBlock(id: string) {
    return this.httpClient.callNoError({
      path: `${BASE}/availability-blocks/${id}`,
      method: 'DELETE',
    });
  }
}
