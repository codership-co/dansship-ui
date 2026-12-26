import { HttpClient } from 'polpo-http-client';

import { DansshipAPIError } from '@core/api';

import type {
  AdminRedemptionsParams,
  AdminRewardRedemption,
  AdminUserRewards,
  LostRhythmPerson,
  RewardMovement,
  RewardRedemption,
  RewardSettings,
  UpdateRewardSettingsPayload,
} from './rewards.models';
import type { OffsetPage, OffsetPageParams } from '../common/common.models';

export class RewardsAdminAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async getRedemptions({ search, ...params }: AdminRedemptionsParams) {
    return this.httpClient.callNoError<OffsetPage<AdminRewardRedemption>>({
      path: '/admin/rewards/redemptions',
      method: 'GET',
      params: search ? { ...params, search } : params,
    });
  }

  async deliverRedemption(redemptionId: string) {
    return this.httpClient.callNoError<AdminRewardRedemption>({
      path: `/admin/rewards/redemptions/${redemptionId}/deliver`,
      method: 'POST',
    });
  }

  async cancelRedemption(redemptionId: string) {
    return this.httpClient.callNoError<AdminRewardRedemption>({
      path: `/admin/rewards/redemptions/${redemptionId}/cancel`,
      method: 'POST',
    });
  }

  async getLostRhythm() {
    return this.httpClient.callNoError<Array<LostRhythmPerson>>({ path: '/admin/rewards/lost-rhythm', method: 'GET' });
  }

  async getSettings() {
    return this.httpClient.callNoError<RewardSettings>({ path: '/admin/rewards/settings', method: 'GET' });
  }

  async updateSettings(payload: UpdateRewardSettingsPayload) {
    return this.httpClient.callNoError<RewardSettings, UpdateRewardSettingsPayload>({
      path: '/admin/rewards/settings',
      method: 'PUT',
      data: payload,
    });
  }

  async getUserSummary(userId: string) {
    return this.httpClient.callNoError<AdminUserRewards>({ path: `/admin/rewards/users/${userId}`, method: 'GET' });
  }

  async getUserRedemptions(userId: string, params: OffsetPageParams) {
    return this.httpClient.callNoError<OffsetPage<RewardRedemption>>({
      path: `/admin/rewards/users/${userId}/redemptions`,
      method: 'GET',
      params: { ...params },
    });
  }

  async getUserMovements(userId: string, params: OffsetPageParams) {
    return this.httpClient.callNoError<OffsetPage<RewardMovement>>({
      path: `/admin/rewards/users/${userId}/movements`,
      method: 'GET',
      params: { ...params },
    });
  }
}
