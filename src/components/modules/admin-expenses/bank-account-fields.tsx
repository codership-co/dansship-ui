import { useTranslation } from 'react-i18next';

import { accountTypeLabel } from './payee-format';

import { Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@components/ui';

import type { BankAccount, PayeeAccountType } from '@core/api';

const ACCOUNT_TYPES: Array<PayeeAccountType> = ['savings', 'checking', 'bre_b'];

interface BankAccountFieldsProps {
  account: BankAccount;
  onChange: (account: BankAccount) => void;
  /** Pieces that cannot be changed here. */
  locked?: Partial<Record<keyof BankAccount, boolean>>;
}

/** Where somebody is paid. A Bre-B key has no bank. */
export function BankAccountFields({ account, onChange, locked = {} }: BankAccountFieldsProps) {
  const { t } = useTranslation();
  const isKey = account.account_type === 'bre_b';

  return (
    <>
      <div className='grid grid-cols-2 gap-3'>
        <div className='grid content-start gap-1.5'>
          <Label htmlFor='payee-account-type'>{t('profile:paymentDocuments.accountType')}</Label>
          <Select
            value={account.account_type}
            onValueChange={value => onChange({ ...account, account_type: value as PayeeAccountType })}
            disabled={locked.account_type}
          >
            <SelectTrigger id='payee-account-type'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ACCOUNT_TYPES.map(value => (
                <SelectItem key={value} value={value}>
                  {accountTypeLabel(t, value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {isKey ? null : (
          <div className='grid content-start gap-1.5'>
            <Label htmlFor='payee-bank'>{t('profile:paymentDocuments.bankName')}</Label>
            <Input
              id='payee-bank'
              maxLength={255}
              disabled={locked.bank_name}
              value={account.bank_name ?? ''}
              onChange={event => onChange({ ...account, bank_name: event.target.value })}
            />
          </div>
        )}
      </div>
      <div className='grid gap-1.5'>
        <Label htmlFor='payee-account'>{t(`profile:paymentDocuments.${isKey ? 'llave' : 'accountNumber'}`)}</Label>
        <Input
          id='payee-account'
          maxLength={64}
          disabled={locked.account_number}
          value={account.account_number}
          onChange={event => onChange({ ...account, account_number: event.target.value })}
        />
      </div>
    </>
  );
}
