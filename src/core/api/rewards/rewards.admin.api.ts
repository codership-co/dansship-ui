import { HttpClient } from 'polpo-http-client';

import { uploadFileWithPresignedRetry } from '../common/put-file-to-presigned-url';
import { reduceImage } from '../common/reduce-image';

import { DansshipAPIError } from '@core/api';

import type {
  AchievementOptions,
  AchievementPayload,
  AdminAchievement,
  AdminMedalType,
  AdminRedemptionsParams,
  AdminRewardChallenge,
  AdminRewardRedemption,
  AdminUserRewards,
  LostRhythmPerson,
  MedalLevel,
  MedalTypePayload,
  PointsAdjustmentPayload,
  RewardChallengePayload,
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

  async getChallenges(params: OffsetPageParams) {
    return this.httpClient.callNoError<OffsetPage<AdminRewardChallenge>>({
      path: '/admin/rewards/challenges',
      method: 'GET',
      params: { ...params },
    });
  }

  async createChallenge(payload: RewardChallengePayload) {
    return this.httpClient.callNoError<AdminRewardChallenge, RewardChallengePayload>({
      path: '/admin/rewards/challenges',
      method: 'POST',
      data: payload,
    });
  }

  async updateChallenge(challengeId: string, payload: RewardChallengePayload) {
    return this.httpClient.callNoError<AdminRewardChallenge, RewardChallengePayload>({
      path: `/admin/rewards/challenges/${challengeId}`,
      method: 'PUT',
      data: payload,
    });
  }

  async setChallengeActive(challengeId: string, isActive: boolean) {
    return this.httpClient.callNoError<AdminRewardChallenge>({
      path: `/admin/rewards/challenges/${challengeId}/${isActive ? 'activate' : 'deactivate'}`,
      method: 'POST',
    });
  }

  async getMedalTypes() {
    return this.httpClient.callNoError<Array<AdminMedalType>>({ path: '/admin/rewards/medal-types', method: 'GET' });
  }

  /** Creates it, or updates the one with that id. */
  async saveMedalType(payload: MedalTypePayload, typeId?: string) {
    return this.httpClient.callNoError<AdminMedalType, MedalTypePayload>({
      path: `/admin/rewards/medal-types${typeId ? `/${typeId}` : ''}`,
      method: typeId ? 'PUT' : 'POST',
      data: payload,
    });
  }

  /** Rejects when the picture could not be saved. */
  async uploadMedalImage(typeId: string, level: MedalLevel, file: File) {
    const path = `/admin/rewards/medal-types/${typeId}/levels/${level}/image`;
    const picture = await reduceImage(file);

    await uploadFileWithPresignedRetry(
      picture,
      async () => {
        const { ok, data, error } = await this.httpClient.callNoError<{ upload_url: string; file_key: string }>({
          path: `${path}/upload-url`,
          method: 'POST',
          data: { content_type: picture.type },
        });

        if (!ok) throw error;

        return data;
      },
      async fileKey => {
        const { ok, error } = await this.httpClient.callNoError<AdminMedalType>({
          path: `${path}/confirm`,
          method: 'POST',
          data: { file_key: fileKey },
        });

        if (!ok) throw error;
      },
    );
  }

  /** Back to the standard medal. */
  async deleteMedalImage(typeId: string, level: MedalLevel) {
    return this.httpClient.callNoError<AdminMedalType>({
      path: `/admin/rewards/medal-types/${typeId}/levels/${level}/image`,
      method: 'DELETE',
    });
  }

  async getAchievements(params: OffsetPageParams) {
    return this.httpClient.callNoError<OffsetPage<AdminAchievement>>({
      path: '/admin/rewards/achievements',
      method: 'GET',
      params: { ...params },
    });
  }

  async getAchievementOptions() {
    return this.httpClient.callNoError<AchievementOptions>({
      path: '/admin/rewards/achievements/options',
      method: 'GET',
    });
  }

  /** Creates it turned off, or updates the one with that id. */
  async saveAchievement(payload: AchievementPayload, achievementId?: string) {
    return this.httpClient.callNoError<AdminAchievement, AchievementPayload>({
      path: `/admin/rewards/achievements${achievementId ? `/${achievementId}` : ''}`,
      method: achievementId ? 'PUT' : 'POST',
      data: payload,
    });
  }

  async setAchievementActive(achievementId: string, isActive: boolean) {
    return this.httpClient.callNoError<AdminAchievement>({
      path: `/admin/rewards/achievements/${achievementId}/${isActive ? 'activate' : 'deactivate'}`,
      method: 'POST',
    });
  }

  async adjustUserPoints(userId: string, payload: PointsAdjustmentPayload) {
    return this.httpClient.callNoError<AdminUserRewards, PointsAdjustmentPayload>({
      path: `/admin/rewards/users/${userId}/adjustments`,
      method: 'POST',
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
