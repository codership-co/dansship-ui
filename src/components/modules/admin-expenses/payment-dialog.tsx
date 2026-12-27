import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { expenseErrorMessage } from './expense-errors';
import { isPaymentReady, newPaymentDraft, PaymentFields, toPaymentPayload } from './payment-fields';

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@components/ui';
import { DansshipAPI, type ExpenseDetail, type ExpenseOptions, type ExpensePayment } from '@core/api';
import { formatPrice } from '@helpers';

const FORM_ID = 'expense-payment-form';

interface PaymentDialogProps {
  expense: ExpenseDetail;
  options: ExpenseOptions;
  /** The payment a person made, when Dansship gives the money back. */
  toReimburse?: ExpensePayment;
  onClose: () => void;
  onSaved: () => void;
}

/** Registers a payment of an expense, or its reimbursement. Mounted only while open. */
export function PaymentDialog({ expense, options, toReimburse, onClose, onSaved }: PaymentDialogProps) {
  const { t } = useTranslation();
  const max = toReimburse?.amount ?? expense.remaining;
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [draft, setDraft] = useState(() => newPaymentDraft(options, String(max)));
  const [isSaving, setIsSaving] = useState(false);
  const canSave = isPaymentReady(draft, options, max) && !isSaving;

  const save = async () => {
    if (!draft.receipt) return;

    setIsSaving(true);

    try {
      const receiptKey = await DansshipAPI.expensesAdmin.uploadFile(draft.receipt);
      const result = toReimburse
        ? await DansshipAPI.expensesAdmin.reimburse(toReimburse.id, {
            paid_on: draft.paidOn,
            receipt_file_key: receiptKey,
          })
        : await DansshipAPI.expensesAdmin.pay(expense.id, toPaymentPayload(draft, idempotencyKey, receiptKey));

      if (!result.ok) {
        toast.error(expenseErrorMessage(t, result.error));

        return;
      }

      toast.success(t(`payments:admin.expenses.payment.${toReimburse ? 'reimbursed' : 'saved'}`));
      onSaved();
    } catch {
      toast.error(t('payments:admin.expenses.uploadFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent className='max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{t(`payments:admin.expenses.payment.${toReimburse ? 'reimburseTitle' : 'title'}`)}</DialogTitle>
          <DialogDescription>
            {toReimburse
              ? t('payments:admin.expenses.payment.reimburseHelp', {
                  name: toReimburse.paid_by?.name,
                })
              : t('payments:admin.expenses.payment.help', {
                  name: expense.payee.name,
                  amount: formatPrice(expense.remaining, 'COP'),
                })}
          </DialogDescription>
        </DialogHeader>
        <form
          id={FORM_ID}
          className='grid gap-4'
          onSubmit={event => {
            event.preventDefault();

            if (canSave) void save();
          }}
        >
          <PaymentFields
            draft={draft}
            options={options}
            onChange={change => setDraft(current => ({ ...current, ...change }))}
            max={max}
            tooMuchText={t('payments:admin.expenses.payment.overRemaining')}
            isReimbursement={Boolean(toReimburse)}
            disabled={isSaving}
          />
        </form>
        <DialogFooter>
          <Button color='primary' variant='outlined' type='button' onClick={onClose}>
            {t('payments:admin.expenses.back')}
          </Button>
          <Button color='primary' variant='solid' type='submit' form={FORM_ID} disabled={!canSave}>
            {t('payments:admin.expenses.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
