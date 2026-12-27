export interface IncomeType {
  id: string;
  name: string;
  /** A sale: its income goes to «Por facturar». */
  is_invoiceable: boolean;
  is_active: boolean;
}

/** A sale Bold notified that no payment of the app explains. */
export interface BoldCharge {
  reference: string;
  /** YYYY-MM-DD */
  received_on: string;
  amount: number;
}

export interface OtherIncomeOptions {
  /** First and last Bogotá day (YYYY-MM-DD) an income can be registered for. */
  starts_on: string;
  today: string;
  bold_charges: Array<BoldCharge>;
}

export type IncomeChannel = 'transfer' | 'bold';

export interface OtherIncomePayload {
  /** One per form, so sending it twice registers it once. */
  idempotency_key: string;
  user_id: string | null;
  payer_name: string | null;
  income_type_id: string;
  description: string;
  channel: IncomeChannel;
  proof_key?: string;
  bold_charge_reference?: string;
  bold_reference?: string;
  /** Not sent with `bold_charge_reference`: Bold's own values are used. */
  received_on?: string;
  amount?: string;
}

export interface IncomeExportQuery {
  q?: string;
  purchase_type?: string;
  /** YYYY-MM */
  month?: string;
}
