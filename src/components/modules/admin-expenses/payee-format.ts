import type { Payee } from '@core/api';
import type { TFunction } from 'i18next';

const ACCOUNT_TYPE_KEYS = {
  savings: 'profile:paymentDocuments.accountTypeSavings',
  checking: 'profile:paymentDocuments.accountTypeChecking',
  bre_b: 'profile:paymentDocuments.accountTypeBreB',
} as const;

export const accountTypeLabel = (t: TFunction, type: keyof typeof ACCOUNT_TYPE_KEYS) => t(ACCOUNT_TYPE_KEYS[type]);

export const payeeDocument = (payee: Payee) =>
  payee.document_number ? [payee.document_type, payee.document_number].filter(Boolean).join(' ') : null;

/** «Bancolombia · Ahorros · 123», or null without an account. */
export function payeeAccount(t: TFunction, payee: Payee) {
  if (!payee.account_number || !payee.account_type) return null;

  return [payee.bank_name, accountTypeLabel(t, payee.account_type), payee.account_number].filter(Boolean).join(' · ');
}
