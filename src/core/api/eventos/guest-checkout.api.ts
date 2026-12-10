import { HttpClient } from 'polpo-http-client';

import { uploadFileWithPresignedRetry } from '../common/put-file-to-presigned-url';
import { toNumber } from '../payments/payments.helpers';

import { toSignupQuote, toSignupResult, type RawSignupQuote, type RawSignupResult } from './participation.api';

import { DansshipAPIError } from '@core/api';

import type { GuestPaymentStatus, GuestSignupApplication, GuestSignupResult } from './guest-checkout.models';
import type { ParticipantForm, SignupQuote } from './participation.models';
import type { PaymentProofContentType, PresignedUrlResponse } from '../payments/payments.models';

type RawGuestStatus = Omit<GuestPaymentStatus, 'amount'> & { amount: string | number };
type RawGuestResult = RawSignupResult & { guest_pass: string | null; guest_pass_expires_at: string | null };

function toGuestStatus(data: RawGuestStatus): GuestPaymentStatus {
  return { ...data, amount: toNumber(data.amount) };
}

/**
 * Buying a «Registro simple» type without a session (ADR-062, addendum 2026-12-09). Step 2 answers a pass
 * that pays this purchase only, by transfer (QR); the payment routes take it in the body (never a URL nor a header).
 */
export class GuestCheckoutAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async getForm(slug: string, typeId: string) {
    return this.httpClient.callNoError<ParticipantForm>({
      path: `/events/by-slug/${slug}/guest/participant-types/${typeId}/form`,
      method: 'GET',
    });
  }

  async quote(slug: string, payload: GuestSignupApplication) {
    return this.httpClient.callNoError<RawSignupQuote, GuestSignupApplication, SignupQuote>(
      { path: `/events/by-slug/${slug}/guest/signups/quote`, method: 'POST', data: payload },
      toSignupQuote,
    );
  }

  async submit(slug: string, payload: GuestSignupApplication) {
    return this.httpClient.callNoError<RawGuestResult, GuestSignupApplication, GuestSignupResult>(
      { path: `/events/by-slug/${slug}/guest/signups`, method: 'POST', data: payload },
      toSignupResult,
    );
  }

  async getPayment(intentId: string, guestPass: string) {
    return this.httpClient.callNoError<RawGuestStatus, { guest_pass: string }, GuestPaymentStatus>(
      { path: `/payments/guest/intents/${intentId}`, method: 'POST', data: { guest_pass: guestPass } },
      toGuestStatus,
    );
  }

  async uploadProof(intentId: string, guestPass: string, file: File) {
    return uploadFileWithPresignedRetry(
      file,
      () =>
        this.httpClient.call<PresignedUrlResponse, { guest_pass: string; content_type: PaymentProofContentType }>({
          path: `/payments/guest/intents/${intentId}/proof/upload-url`,
          method: 'POST',
          data: { guest_pass: guestPass, content_type: file.type as PaymentProofContentType },
        }),
      fileKey =>
        this.httpClient.call<RawGuestStatus, { guest_pass: string; file_key: string }, GuestPaymentStatus>(
          {
            path: `/payments/guest/intents/${intentId}/proof/confirm`,
            method: 'POST',
            data: { guest_pass: guestPass, file_key: fileKey },
          },
          toGuestStatus,
        ),
    );
  }
}
