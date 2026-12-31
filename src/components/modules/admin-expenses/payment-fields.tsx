import { useTranslation } from 'react-i18next';

import { useInvoicingDates } from '../admin-invoicing';

import { ExpenseFileField } from './expense-file-field';

import { Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@components/ui';

import type { ExpenseOptions, ExpensePaymentPayload } from '@core/api';

/** Select value of Dansship, which is not a user. */
const DANSSHIP = 'dansship';

export interface PaymentDraft {
  payerId: string;
  paidOn: string;
  amount: string;
  receipt: File | null;
}

export const newPaymentDraft = (options: ExpenseOptions, amount = ''): PaymentDraft => ({
  payerId: DANSSHIP,
  paidOn: options.today,
  amount,
  receipt: null,
});

/** Money can't go out before the finance start date. */
export const canPayToday = (options: ExpenseOptions) => options.starts_on <= options.today;

/** Every payment says who paid, when, how much, and carries its receipt. */
export const isPaymentReady = (draft: PaymentDraft, options: ExpenseOptions, max: number) =>
  Boolean(draft.receipt) &&
  draft.paidOn >= options.starts_on &&
  draft.paidOn <= options.today &&
  Number(draft.amount) > 0 &&
  Number(draft.amount) <= max;

export const toPaymentPayload = (
  draft: PaymentDraft,
  idempotencyKey: string,
  receiptKey: string,
): ExpensePaymentPayload => ({
  idempotency_key: idempotencyKey,
  paid_by_user_id: draft.payerId === DANSSHIP ? null : draft.payerId,
  paid_on: draft.paidOn,
  amount: draft.amount,
  receipt_file_key: receiptKey,
});

interface PaymentFieldsProps {
  draft: PaymentDraft;
  options: ExpenseOptions;
  onChange: (change: Partial<PaymentDraft>) => void;
  /** The most that can be paid. */
  max: number;
  tooMuchText?: string;
  /** A reimbursement: Dansship pays, always the same amount. */
  isReimbursement?: boolean;
  disabled?: boolean;
}

/** The one form of money that goes out: a payment or a reimbursement. */
export function PaymentFields({
  draft,
  options,
  onChange,
  max,
  tooMuchText,
  isReimbursement = false,
  disabled,
}: PaymentFieldsProps) {
  const { t } = useTranslation();
  const dates = useInvoicingDates();

  if (!canPayToday(options)) {
    return (
      <p role='status' className='m-0 rounded-md border border-warning bg-warning/10 p-3 text-sm'>
        {t('payments:admin.expenses.payment.notStarted', {
          date: dates.day(options.starts_on),
        })}
      </p>
    );
  }

  return (
    <>
      {isReimbursement ? null : (
        <div className='grid gap-1.5'>
          <Label htmlFor='expense-payer'>{t('payments:admin.expenses.payment.payer')}</Label>
          <Select value={draft.payerId} onValueChange={payerId => onChange({ payerId })}>
            <SelectTrigger id='expense-payer'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={DANSSHIP}>{t('payments:admin.expenses.payment.dansship')}</SelectItem>
              {options.payers.map(payer => (
                <SelectItem key={payer.id} value={payer.id}>
                  {payer.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className='grid gap-3 sm:grid-cols-2'>
        <div className='grid content-start gap-1.5'>
          <Label htmlFor='expense-paid-on'>{t('payments:admin.expenses.payment.date')}</Label>
          <Input
            id='expense-paid-on'
            type='date'
            min={options.starts_on}
            max={options.today}
            value={draft.paidOn}
            onChange={event => onChange({ paidOn: event.target.value })}
          />
        </div>
        <div className='grid content-start gap-1.5'>
          <Label htmlFor='expense-paid-amount'>{t('payments:admin.expenses.payment.amount')}</Label>
          <Input
            id='expense-paid-amount'
            type='number'
            inputMode='numeric'
            min={1}
            disabled={isReimbursement}
            value={draft.amount}
            onChange={event => onChange({ amount: event.target.value })}
          />
          {max > 0 && Number(draft.amount) > max ? (
            <p role='alert' className='m-0 text-sm text-alert'>
              {tooMuchText}
            </p>
          ) : null}
        </div>
      </div>
      <ExpenseFileField
        label={t('payments:admin.expenses.payment.receipt')}
        value={draft.receipt}
        onChange={receipt => onChange({ receipt })}
        disabled={disabled}
      />
    </>
  );
}
