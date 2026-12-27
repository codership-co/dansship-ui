import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { TextPromptDialog, useInvoicingDates } from '../admin-invoicing';

import { AccountChangeNotice } from './account-change-notice';
import { CuentaCard } from './cuenta-card';
import { expenseErrorMessage } from './expense-errors';
import { ExpenseFileField } from './expense-file-field';
import { ExpenseStateBadge } from './expense-state-badge';
import { payeeAccount, payeeDocument } from './payee-format';
import { PaymentDialog } from './payment-dialog';

import { SpinnerLoader } from '@components/loaders';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@components/ui';
import { DansshipAPI, type ExpenseOptions, type ExpensePayment } from '@core/api';
import { formatPrice } from '@helpers';
import { usePromise } from '@hooks';

type Action =
  { type: 'pay' } | { type: 'reimburse'; payment: ExpensePayment } | { type: 'void'; payment?: ExpensePayment };

interface ExpenseDetailDialogProps {
  expenseId: string;
  options: ExpenseOptions;
  onClose: () => void;
  onChanged: () => void;
}

/** One expense: its data, support and payments. Mounted only while open. */
export function ExpenseDetailDialog({ expenseId, options, onClose, onChanged }: ExpenseDetailDialogProps) {
  const { t } = useTranslation();
  const dates = useInvoicingDates();
  const [action, setAction] = useState<Action | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const { response, reFetch } = usePromise(() => DansshipAPI.expensesAdmin.get(expenseId), true, [expenseId]);
  const expense = response?.ok ? response.data : undefined;

  const refresh = () => {
    setAction(null);
    onChanged();
    void reFetch();
  };

  const open = async (request: Promise<{ ok: boolean; data?: { view_url: string } | null }>) => {
    const { ok, data } = await request;

    if (ok && data) window.open(data.view_url, '_blank', 'noopener,noreferrer');
    else toast.error(t('payments:admin.expenses.openFailed'));
  };

  const attachSupport = async (file: File | null) => {
    if (!file) return;

    setIsUploading(true);

    try {
      const key = await DansshipAPI.expensesAdmin.uploadFile(file);
      const result = await DansshipAPI.expensesAdmin.attachSupport(expenseId, key);

      if (!result.ok) {
        toast.error(expenseErrorMessage(t, result.error));

        return;
      }

      toast.success(t('payments:admin.expenses.support.saved'));
      refresh();
    } catch {
      toast.error(t('payments:admin.expenses.uploadFailed'));
    } finally {
      setIsUploading(false);
    }
  };

  const voidIt = async ({ reason }: Record<string, string>) => {
    if (action?.type !== 'void') return;

    const result = action.payment
      ? await DansshipAPI.expensesAdmin.voidPayment(action.payment.id, reason)
      : await DansshipAPI.expensesAdmin.voidExpense(expenseId, reason);

    if (!result.ok) {
      toast.error(expenseErrorMessage(t, result.error));

      return;
    }

    toast.success(t(`payments:admin.expenses.void.${action.payment ? 'paymentSuccess' : 'success'}`));
    refresh();
  };

  if (!expense) {
    return (
      <Dialog open onOpenChange={isOpen => (isOpen ? undefined : onClose())}>
        <DialogContent aria-describedby={undefined} className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle>{t('payments:admin.expenses.detail.title')}</DialogTitle>
          </DialogHeader>
          {response && !response.ok ? (
            <p role='alert' className='m-0 text-sm'>
              {expenseErrorMessage(t, response.error)}
            </p>
          ) : (
            <SpinnerLoader />
          )}
        </DialogContent>
      </Dialog>
    );
  }

  const isLive = expense.state !== 'voided';
  const isOwed = expense.remaining > 0;
  const details: Array<[string, string | null]> = [
    ['payee', expense.payee.name],
    ['document', payeeDocument(expense.payee)],
    ['type', expense.expense_type_name],
    ['event', expense.event_name],
    ['amount', formatPrice(expense.amount, 'COP')],
    ['remaining', isOwed && expense.paid_amount > 0 ? formatPrice(expense.remaining, 'COP') : null],
    ['dueOn', isOwed && expense.due_on ? dates.day(expense.due_on) : null],
    ['account', isOwed ? payeeAccount(t, expense.payee) : null],
    ['voidReason', expense.void_reason],
  ];

  return (
    <Dialog open onOpenChange={isOpen => (isOpen ? undefined : onClose())}>
      <DialogContent aria-describedby={undefined} className='max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle className='break-words'>{expense.description}</DialogTitle>
        </DialogHeader>
        <dl className='m-0 grid gap-1 rounded-md border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700'>
          <div className='flex items-center gap-2'>
            <dt className='font-medium'>{t('payments:admin.expenses.detail.state')}:</dt>
            <dd className='m-0'>
              <ExpenseStateBadge state={expense.state} />
            </dd>
          </div>
          {details.map(([key, value]) =>
            value ? (
              <div key={key} className='break-words'>
                <dt className='inline font-medium'>{t(`payments:admin.expenses.detail.${key}`)}:</dt>{' '}
                <dd className='m-0 inline'>{value}</dd>
              </div>
            ) : null,
          )}
        </dl>

        {isLive && isOwed ? <AccountChangeNotice payee={expense.payee} onConfirmed={refresh} /> : null}

        {isLive && expense.payee.kind === 'person' ? (
          <CuentaCard
            expense={expense}
            isUploading={isUploading}
            onUpload={file => void attachSupport(file)}
            onViewSupport={() => void open(DansshipAPI.expensesAdmin.getSupportUrl(expense.id))}
            onViewRut={() => void open(DansshipAPI.expensesAdmin.getRutUrl(expense.payee.id))}
            onChanged={refresh}
          />
        ) : isLive ? (
          <section className='grid gap-2 rounded-md border border-border p-4'>
            {expense.missing_support ? (
              <ExpenseFileField
                label={t('payments:admin.expenses.support.company')}
                value={null}
                onChange={file => void attachSupport(file)}
                disabled={isUploading}
              />
            ) : (
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <span className='font-semibold'>{t('payments:admin.expenses.support.company')}</span>
                <Button
                  color='primary'
                  variant='outlined'
                  size='small'
                  type='button'
                  onClick={() => void open(DansshipAPI.expensesAdmin.getSupportUrl(expense.id))}
                >
                  {t('payments:admin.expenses.view')}
                </Button>
              </div>
            )}
          </section>
        ) : null}

        {expense.payments.length ? (
          <section className='grid gap-3'>
            <p className='m-0 font-semibold'>{t('payments:admin.expenses.payment.list')}</p>
            {expense.payments.map(payment => (
              <div key={payment.id} className='grid gap-1 rounded-md border border-border p-4 text-sm'>
                <span className='font-semibold'>{formatPrice(payment.amount, 'COP')}</span>
                <span className='text-muted-foreground'>
                  {t('payments:admin.expenses.payment.paidBy', {
                    name: payment.paid_by?.name ?? t('payments:admin.expenses.payment.dansship'),
                    date: dates.day(payment.paid_on),
                  })}
                </span>
                {payment.voided_at ? (
                  <span>
                    {t('payments:admin.expenses.payment.voided', {
                      reason: payment.void_reason,
                    })}
                  </span>
                ) : payment.is_to_reimburse ? (
                  <span>
                    {t('payments:admin.expenses.payment.owedTo', {
                      name: payment.paid_by?.name,
                    })}
                  </span>
                ) : payment.reimbursed_on ? (
                  <span>
                    {t('payments:admin.expenses.payment.reimbursedOn', {
                      date: dates.day(payment.reimbursed_on),
                    })}
                  </span>
                ) : null}
                <div className='flex flex-wrap gap-2'>
                  <Button
                    color='primary'
                    variant='outlined'
                    size='small'
                    type='button'
                    onClick={() => void open(DansshipAPI.expensesAdmin.getPaymentFileUrl(payment.id, 'receipt'))}
                  >
                    {t('payments:admin.expenses.payment.viewReceipt')}
                  </Button>
                  {payment.reimbursed_on ? (
                    <Button
                      color='primary'
                      variant='outlined'
                      size='small'
                      type='button'
                      onClick={() =>
                        void open(DansshipAPI.expensesAdmin.getPaymentFileUrl(payment.id, 'reimbursement'))
                      }
                    >
                      {t('payments:admin.expenses.payment.viewReimbursement')}
                    </Button>
                  ) : null}
                  {isLive && payment.is_to_reimburse ? (
                    <Button
                      color='primary'
                      variant='solid'
                      size='small'
                      type='button'
                      onClick={() => setAction({ type: 'reimburse', payment })}
                    >
                      {t('payments:admin.expenses.payment.reimburse')}
                    </Button>
                  ) : null}
                  {isLive && !payment.voided_at ? (
                    <Button
                      color='alert'
                      variant='text'
                      size='small'
                      type='button'
                      onClick={() => setAction({ type: 'void', payment })}
                    >
                      {t('payments:admin.expenses.void.paymentAction')}
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </section>
        ) : null}

        <DialogFooter>
          {isLive ? (
            <Button color='alert' variant='text' type='button' onClick={() => setAction({ type: 'void' })}>
              {t('payments:admin.expenses.void.title')}
            </Button>
          ) : null}
          {isLive && isOwed && !expense.payee.account_change_id ? (
            <Button color='primary' variant='solid' type='button' onClick={() => setAction({ type: 'pay' })}>
              {t('payments:admin.expenses.payment.title')}
            </Button>
          ) : null}
        </DialogFooter>

        {action?.type === 'pay' || action?.type === 'reimburse' ? (
          <PaymentDialog
            expense={expense}
            options={options}
            toReimburse={action.type === 'reimburse' ? action.payment : undefined}
            onClose={() => setAction(null)}
            onSaved={refresh}
          />
        ) : null}
        {action?.type === 'void' ? (
          <TextPromptDialog
            title={t(`payments:admin.expenses.void.${action.payment ? 'paymentAction' : 'title'}`)}
            description={
              action.payment
                ? t('payments:admin.expenses.void.paymentHelp', {
                    amount: formatPrice(action.payment.amount, 'COP'),
                    date: dates.day(action.payment.paid_on),
                  })
                : t('payments:admin.expenses.void.help', {
                    name: expense.description,
                    amount: formatPrice(expense.amount, 'COP'),
                  })
            }
            fields={[{ name: 'reason', label: t('payments:admin.income.void.reason') }]}
            confirmLabel={t(`payments:admin.expenses.void.${action.payment ? 'paymentAction' : 'title'}`)}
            confirmColor='alert'
            onClose={() => setAction(null)}
            onConfirm={voidIt}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
