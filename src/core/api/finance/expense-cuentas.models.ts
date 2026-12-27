import type { BankAccount, PayeeAccountType } from './expenses.models';

/** Opens a cuenta de cobro without session: the secret of the link and the person's document. */
export interface CuentaLinkAccess {
  token: string;
  document_number: string;
}

export interface CuentaLinkView {
  company_name: string;
  company_nit: string;
  full_name: string;
  document_type: string | null;
  document_number: string;
  concept: string;
  amount: number;
  /** «ochocientos mil pesos ($800.000 M/CTE)» */
  amount_clause: string;
  generation_date: string;
  /** Never the full number. */
  account: { bank_name: string | null; account_type: PayeeAccountType; account_number_end: string } | null;
  has_rut: boolean;
  has_bank_certificate: boolean;
  /** False when the person has their own account: they change their data there. */
  can_edit: boolean;
}

export type CuentaFileKind = 'rut' | 'bank-certificate' | 'signature';

export interface CuentaSignPayload extends CuentaLinkAccess {
  full_name: string;
  bank_account?: BankAccount;
  rut_file_key?: string;
  bank_certificate_file_key?: string;
  signature_file_key: string;
}
