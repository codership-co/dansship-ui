import { HttpClient } from 'polpo-http-client';

import { DansshipAPIError } from '@core/api';

import type { AppPlatform, AppUpdateRequestPayload, AppVersionPolicy } from './app-versions.models';

export class AppVersionsAdminAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async get(platform: AppPlatform) {
    return this.httpClient.callNoError<AppVersionPolicy>({ path: `/admin/app-versions/${platform}`, method: 'GET' });
  }

  async setStoreUrl(platform: AppPlatform, storeUrl: string) {
    return this.httpClient.callNoError<AppVersionPolicy, { store_url: string }>({
      path: `/admin/app-versions/${platform}/store-url`,
      method: 'PUT',
      data: { store_url: storeUrl },
    });
  }

  async requestUpdate(platform: AppPlatform, payload: AppUpdateRequestPayload) {
    return this.httpClient.callNoError<AppVersionPolicy, AppUpdateRequestPayload>({
      path: `/admin/app-versions/${platform}/update-request`,
      method: 'PUT',
      data: payload,
    });
  }

  async removeNotice(platform: AppPlatform) {
    return this.httpClient.callNoError<AppVersionPolicy>({
      path: `/admin/app-versions/${platform}/notice`,
      method: 'DELETE',
    });
  }

  async removeBlock(platform: AppPlatform) {
    return this.httpClient.callNoError<AppVersionPolicy>({
      path: `/admin/app-versions/${platform}/block`,
      method: 'DELETE',
    });
  }
}
