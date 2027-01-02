import { HttpClient } from 'polpo-http-client';

import { DansshipAPIError } from '@core/api';

import type {
  AccountDeletionCase,
  AccountDeletionFilters,
  AccountDeletionReport,
  AccountDeletionResolvePayload,
} from './account-deletion.models';

export class AccountDeletionAdminAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async getReport(filters: AccountDeletionFilters) {
    return this.httpClient.callNoError<AccountDeletionReport>({
      path: '/admin/account-deletions',
      method: 'GET',
      params: { ...filters },
    });
  }

  /** Erases the last data of the person. Irreversible. */
  async resolve(id: string, data: AccountDeletionResolvePayload) {
    return this.httpClient.callNoError<AccountDeletionCase, AccountDeletionResolvePayload>({
      path: `/admin/account-deletions/${id}/resolve`,
      method: 'POST',
      data,
    });
  }
}
