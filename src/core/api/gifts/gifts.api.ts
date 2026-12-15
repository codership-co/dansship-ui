import { HttpClient } from 'polpo-http-client';

import { saveBlobAs } from '../common/download-csv';

import { DansshipAPIError } from '@core/api';

import type {
  GiftClaimKey,
  GiftClaimPreview,
  GiftClaimRequest,
  GiftClaimResponse,
  GiftDeliverySettings,
  GiftListItem,
  GiftSendDatePayload,
} from './gifts.models';

export class GiftsAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  /** Public preview by email token or card code (ADR-074). */
  async previewClaim(key: GiftClaimKey) {
    return this.httpClient.callNoError<GiftClaimPreview>({
      path: '/gifts/claim',
      method: 'GET',
      params: key.kind === 'token' ? { token: key.value } : { code: key.value },
    });
  }

  /** Public card front image, used as the `src` of an `<img>`. */
  cardImageUrl(cardCode: string) {
    return `${import.meta.env.VITE_DANSSHIP_API_URL}/gifts/cards/${encodeURIComponent(cardCode)}/image`;
  }

  async claimByKey(key: GiftClaimKey) {
    return key.kind === 'token' ? this.claimGift(key.value) : this.claimGiftByCard(key.value);
  }

  async claimGiftByCard(code: string) {
    return this.httpClient.callNoError<GiftClaimResponse, { code: string }>({
      path: '/gifts/claim/card',
      method: 'POST',
      data: { code },
    });
  }

  async getDeliverySettings() {
    return this.httpClient.callNoError<GiftDeliverySettings>({
      path: '/gifts/delivery-settings',
      method: 'GET',
    });
  }

  async changeSendDate(giftOrderId: string, sendDate: string) {
    return this.httpClient.callNoError<GiftListItem, GiftSendDatePayload>({
      path: `/gifts/${giftOrderId}/send-date`,
      method: 'PATCH',
      data: { send_date: sendDate },
    });
  }

  /**
   * Downloads the printable card. Raw fetch: a download skips DansshipHttpClient,
   * so it does not refresh a 401 or abort on resume.
   */
  async downloadCardPdf(giftOrderId: string) {
    const response = await fetch(`${import.meta.env.VITE_DANSSHIP_API_URL}/gifts/${giftOrderId}/card.pdf`, {
      method: 'GET',
      credentials: 'include',
      headers: { accept: 'application/pdf' },
    });

    if (!response.ok) {
      throw new Error('Gift card download failed');
    }

    const filename =
      /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1] ?? 'tarjeta-regalo.pdf';

    saveBlobAs(await response.blob(), filename);
  }

  async claimGift(token: string) {
    return this.httpClient.callNoError<GiftClaimResponse, GiftClaimRequest>({
      path: '/gifts/claim',
      method: 'POST',
      data: { token },
    });
  }

  async claimGiftById(giftOrderId: string) {
    return this.httpClient.callNoError<GiftClaimResponse>({
      path: `/gifts/${giftOrderId}/claim`,
      method: 'POST',
    });
  }

  async listSent() {
    return this.httpClient.callNoError<Array<GiftListItem>>({
      path: '/gifts/sent',
      method: 'GET',
    });
  }

  async listReceived() {
    return this.httpClient.callNoError<Array<GiftListItem>>({
      path: '/gifts/received',
      method: 'GET',
    });
  }
}
