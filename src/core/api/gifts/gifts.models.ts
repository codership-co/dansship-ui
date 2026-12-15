export enum GiftOrderStatus {
  PENDING_PAYMENT = 'pending_payment',
  PENDING_CLAIM = 'pending_claim',
  CLAIMED = 'claimed',
  EXPIRED = 'expired',
}

export interface GiftClaimPreview {
  /** Fixed card code: the front image is `GiftsAPI.cardImageUrl(card_code)`. */
  card_code: string;
  plan_name: string;
  classes_included: number | null;
  recipient_name: string;
  message: string | null;
  is_anonymous: boolean;
  sender_display_name: string | null;
  /** Null while the gift email has not gone out (card opened before the send day). */
  claim_deadline: string | null;
  status: GiftOrderStatus;
}

/** How the gift page was opened: the email link (token) or the card QR (code). */
export type GiftClaimKey = { kind: 'token'; value: string } | { kind: 'code'; value: string };

export interface GiftDeliverySettings {
  /** Bogotá date, `YYYY-MM-DD`. */
  today: string;
  max_send_date: string;
  send_hour: number;
}

export interface GiftSendDatePayload {
  send_date: string;
}

export interface AdminGiftDelivery {
  gift_order_id: string;
  recipient_name: string;
  recipient_email: string;
  scheduled_send_date: string | null;
  email_sent: boolean;
  claim_email_sent_at: string | null;
  send_hour: number;
  max_send_date: string;
  can_change_delivery: boolean;
  status: GiftOrderStatus;
}

export interface AdminGiftDeliveryPayload {
  send_date: string;
  recipient_email: string;
}

export interface GiftClaimRequest {
  token: string;
}

export interface GiftClaimResponse {
  gift_order_id: string;
  subscription_id: string;
  status: GiftOrderStatus;
  plan_name: string;
  start_date: string;
}

export interface GiftListItem {
  id: string;
  plan_name: string;
  payment_intent_id: string | null;
  classes_included: number | null;
  /** Card code for the front image; always set on a received gift that can be claimed. */
  card_code: string | null;
  recipient_name: string;
  recipient_email: string;
  message: string | null;
  is_anonymous: boolean;
  sender_display_name: string | null;
  status: GiftOrderStatus;
  claim_deadline: string | null;
  claimed_at: string | null;
  created_at: string;
  can_claim: boolean;
  /** Bogotá day the email goes out; null on gifts sent at approval. */
  scheduled_send_date: string | null;
  email_sent: boolean;
  claim_email_sent_at: string | null;
  send_hour: number;
  max_send_date: string;
  can_change_send_date: boolean;
  can_download_card: boolean;
}
