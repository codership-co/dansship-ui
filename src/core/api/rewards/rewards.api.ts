import { HttpClient } from 'polpo-http-client';

import { DansshipAPIError } from '@core/api';

import type {
  CreateRedemptionPayload,
  RewardCatalog,
  RewardMovement,
  RewardRedemption,
  RewardSummary,
} from './rewards.models';
import type { OffsetPage, OffsetPageParams } from '../common/common.models';

export class RewardsAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  /** `personUserId`: one of the guardian's minors; the signed-in person by default. */
  async getSummary(personUserId?: string) {
    return this.httpClient.callNoError<RewardSummary>({
      path: '/rewards/me',
      method: 'GET',
      params: personUserId ? { person_user_id: personUserId } : undefined,
    });
  }

  async getCatalog() {
    return this.httpClient.callNoError<RewardCatalog>({ path: '/rewards/me/catalog', method: 'GET' });
  }

  async getRedemptions(params: OffsetPageParams) {
    return this.httpClient.callNoError<OffsetPage<RewardRedemption>>({
      path: '/rewards/me/redemptions',
      method: 'GET',
      params: { ...params },
    });
  }

  async getMovements(params: OffsetPageParams) {
    return this.httpClient.callNoError<OffsetPage<RewardMovement>>({
      path: '/rewards/me/movements',
      method: 'GET',
      params: { ...params },
    });
  }

  async redeem(payload: CreateRedemptionPayload) {
    return this.httpClient.callNoError<RewardRedemption, CreateRedemptionPayload>({
      path: '/rewards/me/redemptions',
      method: 'POST',
      data: payload,
    });
  }

  async cancelRedemption(redemptionId: string) {
    return this.httpClient.callNoError<RewardRedemption>({
      path: `/rewards/me/redemptions/${redemptionId}/cancel`,
      method: 'POST',
    });
  }
}
