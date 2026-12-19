import { HttpClient } from 'polpo-http-client';

import { normalizeSubscription } from './subscriptions.helpers';

import { DansshipAPIError } from '@core/api';

import type {
  ActiveSubscription,
  SubscriptionDetail,
  ExtendSubscriptionPayload,
  FreezeRequestPayload,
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

  /** `reschedule`: preview new dates for the scheduled freeze. */
  async previewFreeze(subscriptionId: string, payload: FreezeRequestPayload, reschedule = false) {
    return this.httpClient.callNoError<SubscriptionFreezePreview>({
      path: `/admin/subscriptions/${subscriptionId}/freeze-preview`,
      method: 'GET',
      params: { ...payload, ...(reschedule ? { reschedule: true } : {}) },
    });
  }

  async freeze(subscriptionId: string, payload: FreezeRequestPayload) {
    return this.httpClient.callNoError<ActiveSubscription, FreezeRequestPayload>(
      {
        path: `/admin/subscriptions/${subscriptionId}/freeze`,
        method: 'POST',
        data: payload,
      },
      normalizeSubscription,
    );
  }

  /** New dates for the scheduled freeze; a start of today freezes now. */
  async rescheduleFreeze(subscriptionId: string, payload: Required<FreezeRequestPayload>) {
    return this.httpClient.callNoError<ActiveSubscription, Required<FreezeRequestPayload>>(
      {
        path: `/admin/subscriptions/${subscriptionId}/scheduled-freeze`,
        method: 'PUT',
        data: payload,
      },
      normalizeSubscription,
    );
  }

  async cancelScheduledFreeze(subscriptionId: string) {
    return this.httpClient.callNoError<ActiveSubscription>(
      {
        path: `/admin/subscriptions/${subscriptionId}/scheduled-freeze`,
        method: 'DELETE',
      },
      normalizeSubscription,
    );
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
