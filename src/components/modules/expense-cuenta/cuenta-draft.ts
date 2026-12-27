import { accountTypeLabel } from '../admin-expenses/payee-format';

import type { BankAccount, CuentaFileKind, CuentaLinkView } from '@core/api';
import type { TFunction } from 'i18next';

/** What the person is filling. ``account`` is null while the saved one is kept. */
export interface CuentaDraft {
  name: string;
  account: BankAccount | null;
  files: Partial<Record<CuentaFileKind, { key: string; file: File }>>;
}

export const EMPTY_ACCOUNT: BankAccount = { account_type: 'savings', account_number: '', bank_name: '' };

export const newCuentaDraft = (cuenta: CuentaLinkView): CuentaDraft => ({
  name: cuenta.full_name,
  account: cuenta.account ? null : EMPTY_ACCOUNT,
  files: {},
});

export const isAccountReady = (account: BankAccount | null) =>
  !account || Boolean(account.account_number.trim() && (account.account_type === 'bre_b' || account.bank_name?.trim()));

/** «Bancolombia · Ahorros ••••2222»: the saved account is never shown whole. */
export function maskedAccount(t: TFunction, account: NonNullable<CuentaLinkView['account']>) {
  const bank = [account.bank_name, accountTypeLabel(t, account.account_type)].filter(Boolean).join(' · ');

  return `${bank} ••••${account.account_number_end}`;
}
