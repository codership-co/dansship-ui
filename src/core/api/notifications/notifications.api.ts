import { HttpClient } from 'polpo-http-client';

import { DansshipAPIError } from '@core/api';

import type { NotificationPreference } from './notifications.models';

export class NotificationsAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  /** The notices the signed-in person can turn on or off (ADR-084). */
  async getMyPreferences() {
    return this.httpClient.callNoError<Array<NotificationPreference>>({
      path: '/me/notification-preferences',
      method: 'GET',
    });
  }

  async updateMyPreference({ type, enabled }: NotificationPreference) {
    return this.httpClient.callNoError<NotificationPreference>({
      path: `/me/notification-preferences/${type}`,
      method: 'PUT',
      data: { enabled },
    });
  }
}
