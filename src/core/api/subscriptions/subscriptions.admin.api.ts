import { HttpClient } from 'polpo-http-client';

import { normalizeSubscription } from './subscriptions.helpers';

import { DansshipAPIError } from '@core/api';

import type {
  ActiveSubscription,
  SubscriptionDetail,
  ExtendSubscriptionPayload,
  SubscriptionFreezePreview,
  SubscriptionUnfreezePreview,
} from './subscriptions.models';

export class SubscriptionsAdminAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async getDetail(subscriptionId: string) {
    return this.httpClient.callNoError<SubscriptionDetail>({
      path: `/admin/subscriptions/${subscriptionId}`,
      method: 'GET',
    });
  }

  async getUserSubscriptions(userId: string) {
    return this.httpClient.callNoError<Array<ActiveSubscription>>({
      path: `/admin/subscriptions/user/${userId}`,
      method: 'GET',
    });
  }

  async previewFreeze(subscriptionId: string, days: number) {
    return this.httpClient.callNoError<SubscriptionFreezePreview>({
      path: `/admin/subscriptions/${subscriptionId}/freeze-preview`,
      method: 'GET',
      params: { days },
    });
  }

  async freeze(subscriptionId: string, days: number) {
    return this.httpClient.callNoError<ActiveSubscription>({
      path: `/admin/subscriptions/${subscriptionId}/freeze`,
      method: 'POST',
      data: { days },
    });
  }

  async previewUnfreeze(subscriptionId: string) {
    return this.httpClient.callNoError<SubscriptionUnfreezePreview>({
      path: `/admin/subscriptions/${subscriptionId}/unfreeze-preview`,
      method: 'GET',
    });
  }

  async unfreeze(subscriptionId: string) {
    return this.httpClient.callNoError<ActiveSubscription>({
      path: `/admin/subscriptions/${subscriptionId}/unfreeze`,
      method: 'POST',
    });
  }

  async extend(subscriptionId: string, payload: ExtendSubscriptionPayload) {
    return this.httpClient.callNoError<ActiveSubscription, ExtendSubscriptionPayload>(
      {
        path: `/admin/subscriptions/${subscriptionId}/extend`,
        method: 'POST',
        data: payload,
      },
      normalizeSubscription,
    );
  }
}
