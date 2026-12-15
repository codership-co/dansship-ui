import { HttpClient } from 'polpo-http-client';

import { uploadFileWithPresignedRetry } from '../common/put-file-to-presigned-url';

import { normalizeAdminDetail, normalizeAdminPage, normalizeIntent } from './payments.helpers';

import { AdminGiftDelivery, AdminGiftDeliveryPayload, DansshipAPIError, PaymentProofContentType } from '@core/api';

import type {
  AdminPaymentReviewPayload,
  AdminPaymentsPage,
  AdminPaymentsQuery,
  BoldFallbackSyncResponse,
  ConfirmPaymentProofPayload,
  PaymentIntent,
  PaymentIntentDetail,
  PaymentProofUploadRequest,
  PresignedUrlResponse,
  ProofViewUrlResponse,
} from './payments.models';

export class PaymentsAdminAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async getAdminPayments({ month, ...query }: AdminPaymentsQuery, page: number, pageSize: number) {
    const params: Record<string, string> = { page: String(page), page_size: String(pageSize) };

    for (const [key, value] of Object.entries(query)) {
      if (value) params[key] = value;
    }

    if (month) {
      const [year, monthNumber] = month.split('-');

      params.year = year;
      params.month = String(Number(monthNumber));
    }

    return this.httpClient.callNoError<AdminPaymentsPage>(
      { path: '/admin/payments', method: 'GET', params },
      normalizeAdminPage,
    );
  }

  async getAdminPaymentDetail(id: string) {
    return this.httpClient.callNoError<PaymentIntentDetail>(
      {
        path: `/admin/payments/${id}`,
        method: 'GET',
      },
      normalizeAdminDetail,
    );
  }

  async getAdminPaymentProofViewUrl(id: string) {
    return this.httpClient.callNoError<ProofViewUrlResponse>({
      path: `/admin/payments/${id}/proof/view-url`,
      method: 'GET',
    });
  }

  private async getAdminProofUploadUrl(id: string, payload: PaymentProofUploadRequest) {
    return this.httpClient.call<PresignedUrlResponse, PaymentProofUploadRequest>({
      path: `/admin/payments/${id}/proof/upload-url`,
      method: 'POST',
      data: payload,
    });
  }

  private async confirmAdminProofUpload(id: string, payload: ConfirmPaymentProofPayload) {
    return this.httpClient.call<PaymentIntent, ConfirmPaymentProofPayload>(
      {
        path: `/admin/payments/${id}/proof/confirm`,
        method: 'POST',
        data: payload,
      },
      normalizeIntent,
    );
  }

  async uploadAdminProof(id: string, file: File) {
    return uploadFileWithPresignedRetry(
      file,
      () =>
        this.getAdminProofUploadUrl(id, {
          content_type: file.type as PaymentProofContentType,
        }),
      fileKey => this.confirmAdminProofUpload(id, { file_key: fileKey }),
    );
  }

  async reviewPayment(id: string, payload: AdminPaymentReviewPayload) {
    return this.httpClient.callNoError<PaymentIntent, AdminPaymentReviewPayload>(
      {
        path: `/admin/payments/${id}/review`,
        method: 'POST',
        data: payload,
      },
      normalizeIntent,
    );
  }

  /** Send date and recipient email of a gift payment, while its email has not gone out. */
  async updateGiftDelivery(id: string, payload: AdminGiftDeliveryPayload) {
    return this.httpClient.callNoError<AdminGiftDelivery, AdminGiftDeliveryPayload>({
      path: `/admin/payments/${id}/gift-delivery`,
      method: 'PATCH',
      data: payload,
    });
  }

  async syncBoldPayment(id: string) {
    return this.httpClient.callNoError<BoldFallbackSyncResponse>({
      path: `/admin/payments/${id}/bold/sync`,
      method: 'POST',
    });
  }
}
