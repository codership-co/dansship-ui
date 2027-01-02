import { HttpClient } from 'polpo-http-client';

import { DansshipAPIError } from '@core/api';

import type {
  AccountDeletionConfirmPayload,
  AccountDeletionPreview,
  AccountDeletionResult,
  DeletionCode,
} from './account-deletion.models';

export class AccountDeletionAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  /** What the person loses and what stays pending. Changes nothing. */
  async getPreview() {
    return this.httpClient.callNoError<AccountDeletionPreview>({ path: '/me/account-deletion', method: 'GET' });
  }

  async sendCode() {
    return this.httpClient.callNoError<DeletionCode>({ path: '/me/account-deletion/code', method: 'POST' });
  }

  /** Irreversible. The API closes the session unless the team has to review it. */
  async confirm(data: AccountDeletionConfirmPayload) {
    return this.httpClient.callNoError<AccountDeletionResult, AccountDeletionConfirmPayload>({
      path: '/me/account-deletion/confirm',
      method: 'POST',
      data,
    });
  }
}
