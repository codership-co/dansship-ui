import type { BillablePayment, BillingStatus } from '../electronic-invoices/electronic-invoices.models';
import type { IncomeChannel } from '../finance/finance.models';
import type { AdminGiftDelivery } from '../gifts/gifts.models';
import type { RentalSeriesSchedule } from '../studio-rental/studio-rental.models';

export enum PaymentMethod {
  TRANSFER = 'transfer',
  CARD = 'card',
  WALLET = 'wallet',
}

export enum PaymentStatus {
  PENDING_MANUAL_REVIEW = 'pending_manual_review',
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
}

export type PurchaseType =
  | 'plan'
  | 'merch'
  | 'workshop'
  | 'event'
  | 'event_installment'
  | 'private_class'
  | 'studio_rental'
  | 'class_recovery'
  | 'other_income'
  | (string & {});

export enum PaymentProofContentType {
  JPEG = 'image/jpeg',
  PNG = 'image/png',
  WEBP = 'image/webp',
}
export const PaymentProofContentTypesList = Object.values(PaymentProofContentType);

export interface CreatePaymentIntentPayload {
  plan_id: string;
  payment_method_type: PaymentMethod;
  discount_code?: string;
  referral_code?: string;
  start_date?: string;
  is_gift?: boolean;
  gift_recipient_name?: string;
  gift_recipient_email?: string;
  gift_message?: string;
  /** @deprecated An empty `gift_sender_display_name` already means anonymous (ADR-074). */
  gift_is_anonymous?: boolean;
  gift_sender_display_name?: string;
  /** Bogotá day the gift email goes out, `YYYY-MM-DD`; omitted = when the payment is approved. */
  gift_send_date?: string;
  is_duo?: boolean;
  duo_partner_email?: string;
  is_quarterly?: boolean;
  /** Required (true) when the preview returned promotion terms. */
  promotion_terms_accepted?: boolean;
  promotion_terms_version_id?: string;
}

export interface BoldCheckoutConfig {
  order_id: string;
  currency: string;
  amount: string;
  api_key: string;
  integrity_signature: string;
  description: string;
  redirection_url: string;
  render_mode: 'embedded';
  customer_data?: string | null;
  /** Tax already included in the amount, in Bold's format (e.g. `vat-19`). Null when the sale has none. */
  tax?: string | null;
}

export interface BoldCheckoutBootstrapResponse {
  intent: PaymentIntent;
  checkout: BoldCheckoutConfig;
}

export interface PaymentProofUploadRequest {
  content_type: PaymentProofContentType;
}

export interface ConfirmPaymentProofPayload {
  file_key: string;
}

export interface AdminPaymentReviewPayload {
  action: 'approve' | 'reject';
  admin_notes?: string;
}

export interface BoldFallbackSyncResponse {
  intent: PaymentIntent;
  outcome: string;
  event_type?: string | null;
  bold_payment_id?: string | null;
  notifications_count: number;
  message: string;
}

export interface PaymentEntityReference {
  id: string;
  name?: string | null;
  human_identifier?: string | null;
}

export interface PaymentIntent {
  id: string;
  /** Null only for an other income of someone without an account. */
  user_id: string | null;
  amount: number;
  wallet_amount_applied?: number;
  currency: string;
  purchase_type: PurchaseType;
  reference_id: string;
  payment_method_type: PaymentMethod;
  status: PaymentStatus;
  /** What this payment covers, wallet included (payment detail only). */
  purchase_total?: number | null;
  /** Null when the payment kept no original price. */
  original_price?: number | null;
  discount_amount?: number | null;
  gateway_provider: string | null;
  gateway_reference: string | null;
  proof_url: string | null;
  subscription_id: string | null;
  tax_type_name_snapshot?: string | null;
  tax_rate_percentage_snapshot?: number | null;
  tax_amount?: number | null;
  base_amount?: number | null;
  metadata: Record<string, unknown> | null;
  is_gift?: boolean;
  gift_recipient_email?: string | null;
  is_duo?: boolean;
  duo_partner_email?: string | null;
  is_quarterly?: boolean;
  admin_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  user?: PaymentEntityReference | null;
  reviewer?: PaymentEntityReference | null;
  purchase_reference?: PaymentEntityReference | null;
  subscription?: PaymentEntityReference | null;
}

export interface PaymentAttempt {
  gateway_transaction_id: string | null;
  status: PaymentStatus;
  processed_at: string;
  card_brand: string | null;
  masked_pan: string | null;
}

export interface PaymentIntentDetail extends PaymentIntent {
  discount_code: string | null;
  plan_name?: string | null;
  referral_code?: string | null;
  attempts?: Array<PaymentAttempt>;
  /** Only for approved payments, and with `manage:electronic_invoice`. */
  billing?: BillablePayment | null;
  /** Gift payments only: when the gift email goes out and to whom (ADR-074). */
  gift?: AdminGiftDelivery | null;
}

export interface PresignedUrlResponse {
  upload_url: string;
  file_key: string;
}

export interface ProofViewUrlResponse {
  view_url: string;
  expires_in: number;
}

export interface AdminPaymentPerson {
  full_name: string;
  document_type: string | null;
  document_number: string | null;
}

/** What an other income (money received outside the app) adds to its payment. */
export interface OtherIncomeInfo {
  income_type_name: string;
  description: string;
  channel: IncomeChannel;
  bold_reference: string | null;
  missing_support: boolean;
  registered_by: string | null;
  void_reason: string | null;
}

export interface AdminPaymentItem extends PaymentIntent {
  kind: 'payment';
  person: AdminPaymentPerson;
  other_income?: OtherIncomeInfo | null;
  /** Approval time of approved payments; creation time of the others. */
  effective_at: string;
  /** Only for approved payments, and with `manage:electronic_invoice`. */
  billing: BillablePayment | null;
}

/** Event money returned outside the app. Read-only: it is marked in the event. */
export interface OutsideRefundItem {
  kind: 'outside_refund';
  /** The event signup. */
  id: string;
  user_id: string | null;
  event_id: string;
  event_name: string;
  person: AdminPaymentPerson;
  email: string | null;
  /** Negative. */
  amount: number;
  effective_at: string;
}

export type AdminPaymentRow = AdminPaymentItem | OutsideRefundItem;

/** A purchase type, or one of the two rows that are not a type of purchase. */
export type AdminPaymentType = PurchaseType | 'outside_refund' | 'collaboration';

export interface AdminPaymentsQuery {
  q?: string;
  status?: PaymentStatus;
  purchase_type?: AdminPaymentType;
  billing_status?: BillingStatus;
  user_id?: string;
  /** YYYY-MM */
  month?: string;
}

export interface AdminPaymentsPage {
  items: Array<AdminPaymentRow>;
  total: number;
  page: number;
  page_size: number;
  summary: {
    review_count: number;
    review_amount: number;
    pending_invoice_count: number | null;
    pending_invoice_amount: number | null;
    /** Null without `manage:finance` and for events in collaboration. */
    income: number | null;
  };
}

export interface PaymentPreviewRequest {
  purchase_type?: PurchaseType;
  plan_id?: string;
  discount_code?: string;
  referral_code?: string;
  is_gift?: boolean;
  gift_recipient_email?: string;
  is_duo?: boolean;
  duo_partner_email?: string;
  is_quarterly?: boolean;
  /** Plan start the buyer picked (ISO). Only used to preview `plan_expires_on`; the server ignores it when it owns the start. */
  start_date?: string;
  room_id?: string;
  resource_id?: string | null;
  start_time?: string;
  end_time?: string;
  duration_hours?: number | string;
  payment_option?: 'full' | 'fifty_fifty';
  /** Weekly rental: the API counts the dates and prices them all. */
  series?: RentalSeriesSchedule;
  event_slug?: string;
}

/** Checkout input whose code is valid but lost to a larger discount: only the largest one applies. */
export type OutrankedCode = 'discount_code' | 'referral_code';

export interface AppliedDiscountPreview {
  code: string;
  name: string;
  type: string;
  value: string | number;
  calculated_amount: string | number;
  label_key?: string | null;
}

export interface AppliedDiscountMapped {
  code: string;
  name: string;
  type: string;
  value: number;
  calculatedAmount: number;
  labelKey?: string | null;
}

export interface PromotionTermsPreview {
  version_id: string;
  version: number;
  title: string;
  /** Public URL of the terms PDF. */
  file_url: string;
}

export interface PromotionPreview {
  code: string;
  label_key: string;
  discount_percentage: string | number | null;
  original_price: string | number;
  promotional_price: string | number;
  start_rule: string | null;
  ignored_inputs: Array<string>;
  terms: PromotionTermsPreview | null;
}

export interface PromotionPreviewMapped {
  code: string;
  labelKey: string;
  discountPercentage: number | null;
  originalPrice: number;
  promotionalPrice: number;
  /** `on_approval` while the server fixes the start date; null otherwise. */
  startRule: string | null;
  ignoredInputs: Array<string>;
  terms: PromotionTermsPreview | null;
}

export interface GiftClaimPolicyPreview {
  claim_days: number;
  refund_to_wallet: boolean;
}

export interface InstallmentChargeOption {
  sequences: Array<number>;
  amount: string | number;
  base_amount: string | number;
  tax_amount: string | number;
  amount_to_charge: string | number;
  /** What stays pending after paying this option. */
  balance_amount?: string | number | null;
}

export interface InstallmentChargeOptionMapped {
  sequences: Array<number>;
  amount: number;
  base_amount: number;
  tax_amount: number;
  amount_to_charge: number;
  balance_amount: number | null;
}

export interface PaymentPreviewResponse {
  base_amount: string;
  discount_applied: boolean;
  discount_type: string | null;
  discount_value: string | null;
  final_price: string;
  is_valid: boolean;
  original_price: string;
  rejection_reason: string | null;
  tax_amount: string;
  tax_rate_percentage: string;
  tax_type_name: string;
  bonus_classes_granted?: number | null;
  bonus_expires_days?: number | null;
  bonus_benefit_name?: string | null;
  discount_benefit_code?: string | null;
  applied_discounts?: Array<AppliedDiscountPreview>;
  outranked_codes?: Array<OutrankedCode>;
  is_first_plan_purchase?: boolean;
  wallet_amount_applied?: string;
  amount_to_charge?: string;
  payment_option?: 'full' | 'fifty_fifty';
  deposit_amount?: string | null;
  balance_amount?: string | null;
  installment_options?: Array<InstallmentChargeOption>;
  promotion?: PromotionPreview | null;
  gift_claim?: GiftClaimPolicyPreview | null;
  /** Last Bogotá day (YYYY-MM-DD) of the plan this checkout creates. Null when unknown (a gift that starts at claim). */
  plan_expires_on?: string | null;
}

export interface PaymentPreviewMappedResponse {
  base_amount: number;
  discount_applied: boolean;
  discount_type: string | null;
  discount_value: number;
  final_price: number;
  is_valid: boolean;
  original_price: number;
  rejection_reason: string | null;
  tax_amount: number;
  tax_rate_percentage: number;
  tax_type_name: string;
  bonus_classes_granted: number | null;
  bonus_expires_days: number | null;
  bonus_benefit_name: string | null;
  discount_benefit_code: string | null;
  applied_discounts: Array<AppliedDiscountMapped>;
  outranked_codes: Array<OutrankedCode>;
  is_first_plan_purchase: boolean;
  wallet_amount_applied: number;
  amount_to_charge: number;
  payment_option: 'full' | 'fifty_fifty';
  deposit_amount: number | null;
  balance_amount: number | null;
  installment_options: Array<InstallmentChargeOptionMapped>;
  promotion: PromotionPreviewMapped | null;
  gift_claim: GiftClaimPolicyPreview | null;
  plan_expires_on: string | null;
}
