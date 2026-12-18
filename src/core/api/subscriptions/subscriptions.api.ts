import { HttpClient } from 'polpo-http-client';

import { normalizePlan, normalizeSubscription } from './subscriptions.helpers';

import { DansshipAPIError } from '@core/api';

import type {
  ActiveSubscription,
  FreezeRequestPayload,
  MySubscriptionsResponse,
  PublicPlan,
  PurchaseSubscriptionPayload,
  SubscriptionFreezePreview,
  SubscriptionSummary,
  SubscriptionUnfreezePreview,
} from './subscriptions.models';

export class SubscriptionsAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async getPublicPlans() {
    return this.httpClient.callNoError<Array<PublicPlan>>(
      {
        path: '/landing/plans/top',
        method: 'GET',
      },
      plans => plans.map(normalizePlan),
    );
  }

  async getActivePlans() {
    return this.httpClient.callNoError<Array<PublicPlan>>(
      {
        path: '/plans',
        method: 'GET',
      },
      plans => plans.map(normalizePlan),
    );
  }

  async purchaseSubscription(payload: PurchaseSubscriptionPayload) {
    return this.httpClient.callNoError<ActiveSubscription, PurchaseSubscriptionPayload>({
      path: '/subscriptions',
      method: 'POST',
      data: payload,
    });
  }

  async getMySubscriptions() {
    return this.httpClient.callNoError<MySubscriptionsResponse>(
      {
        path: '/subscriptions/me',
        method: 'GET',
      },
      data => ({
        subscriptions: (data.subscriptions ?? []).map(normalizeSubscription),
        summary: data.summary ?? {
          total_remaining_classes: 0,
          total_bonus_classes: 0,
          active_count: 0,
          next_expiration: null,
          trial_eligible: false,
        },
      }),
    );
  }

  /** `reschedule`: preview new dates for the scheduled freeze. */
  async previewFreeze(subscriptionId: string, payload: FreezeRequestPayload, reschedule = false) {
    return this.httpClient.callNoError<SubscriptionFreezePreview>({
      path: `/subscriptions/${subscriptionId}/freeze-preview`,
      method: 'GET',
      params: { ...payload, ...(reschedule ? { reschedule: true } : {}) },
    });
  }

  async freeze(subscriptionId: string, payload: FreezeRequestPayload) {
    return this.httpClient.callNoError<ActiveSubscription, FreezeRequestPayload>(
      {
        path: `/subscriptions/${subscriptionId}/freeze`,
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
        path: `/subscriptions/${subscriptionId}/scheduled-freeze`,
        method: 'PUT',
        data: payload,
      },
      normalizeSubscription,
    );
  }

  async cancelScheduledFreeze(subscriptionId: string) {
    return this.httpClient.callNoError<ActiveSubscription>(
      {
        path: `/subscriptions/${subscriptionId}/scheduled-freeze`,
        method: 'DELETE',
      },
      normalizeSubscription,
    );
  }

  async previewUnfreeze(subscriptionId: string) {
    return this.httpClient.callNoError<SubscriptionUnfreezePreview>({
      path: `/subscriptions/${subscriptionId}/unfreeze-preview`,
      method: 'GET',
    });
  }

  async unfreeze(subscriptionId: string) {
    return this.httpClient.callNoError<ActiveSubscription>({
      path: `/subscriptions/${subscriptionId}/unfreeze`,
      method: 'POST',
    });
  }

  async getSubscriptionSummary() {
    return this.httpClient.callNoError<SubscriptionSummary>({
      path: '/subscriptions/me/summary',
      method: 'GET',
    });
  }
}
