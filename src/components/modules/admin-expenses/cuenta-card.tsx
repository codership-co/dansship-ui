import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { useInvoicingDates } from '../admin-invoicing';

import { expenseErrorMessage } from './expense-errors';
import { ExpenseFileField } from './expense-file-field';

import { Badge, Input } from '@components/ui';
import { DansshipAPI, type CuentaState, type ExpenseDetail } from '@core/api';

const VARIANTS: Record<CuentaState, 'default' | 'secondary' | 'destructive'> = {
  sent: 'secondary',
  expired: 'destructive',
  locked: 'destructive',
  signed: 'default',
  disagreed: 'destructive',
};

interface CuentaCardProps {
  expense: ExpenseDetail;
  isUploading: boolean;
  onUpload: (file: File | null) => void;
  onViewSupport: () => void;
  onViewRut: () => void;
  onChanged: () => void;
}

/** The cuenta de cobro of a person: sent by link, or uploaded already signed. */
export function CuentaCard({ expense, isUploading, onUpload, onViewSupport, onViewRut, onChanged }: CuentaCardProps) {
  const { t } = useTranslation();
  const dates = useInvoicingDates();
  const [isSending, setIsSending] = useState(false);
  // Shown once: the API keeps only its hash.
  const [url, setUrl] = useState<string | null>(null);
  const { cuenta } = expense;

  const createLink = async (sendEmail: boolean) => {
    setIsSending(true);

    const result = await DansshipAPI.expensesAdmin.createCuentaLink(expense.id, sendEmail);

    setIsSending(false);

    if (!result.ok || !result.data) {
      toast.error(expenseErrorMessage(t, result.error));

      return;
    }

    setUrl(result.data.url);

    if (result.data.url) {
      try {
        await navigator.clipboard.writeText(result.data.url);
        toast.success(t('payments:admin.expenses.cuenta.copied'));
      } catch {
        // Some browsers refuse to copy after a request: it stays on screen.
        toast.info(t('payments:admin.expenses.cuenta.copyByHand'));
      }
    } else {
      toast.success(t('payments:admin.expenses.cuenta.sent', { email: result.data.sent_to }));
    }

    onChanged();
  };

  return (
    <section className='grid gap-3 rounded-md border border-border p-4'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <span className='font-semibold'>{t('payments:admin.expenses.cuenta.title')}</span>
        {cuenta ? (
          <Badge variant={VARIANTS[cuenta.state]}>{t(`payments:admin.expenses.cuenta.state.${cuenta.state}`)}</Badge>
        ) : null}
      </div>
      {cuenta?.disagree_reason ? (
        <p className='m-0 break-words text-sm text-muted-foreground'>{cuenta.disagree_reason}</p>
      ) : null}
      {cuenta?.state === 'sent' || cuenta?.state === 'locked' ? (
        <p className='m-0 text-sm text-muted-foreground'>
          {cuenta.state === 'locked'
            ? t('payments:admin.expenses.cuenta.lockedHelp')
            : t('payments:admin.expenses.cuenta.expiresOn', { date: dates.day(cuenta.expires_at) })}
        </p>
      ) : null}

      {expense.missing_support ? (
        <>
          <div className='flex flex-wrap gap-2'>
            <Button
              color='primary'
              variant='outlined'
              size='small'
              type='button'
              disabled={isSending || isUploading}
              onClick={() => void createLink(true)}
            >
              {t(`payments:admin.expenses.cuenta.${cuenta ? 'resend' : 'send'}`)}
            </Button>
            <Button
              color='primary'
              variant='text'
              size='small'
              type='button'
              disabled={isSending || isUploading}
              onClick={() => void createLink(false)}
            >
              {t('payments:admin.expenses.cuenta.copy')}
            </Button>
          </div>
          {url ? (
            <Input
              readOnly
              value={url}
              aria-label={t('payments:admin.expenses.cuenta.link')}
              onFocus={event => event.target.select()}
            />
          ) : null}
          <ExpenseFileField
            label={t('payments:admin.expenses.cuenta.uploadSigned')}
            value={null}
            onChange={onUpload}
            disabled={isUploading || isSending}
          />
        </>
      ) : (
        <div className='flex flex-wrap gap-2'>
          <Button color='primary' variant='outlined' size='small' type='button' onClick={onViewSupport}>
            {t('payments:admin.expenses.cuenta.view')}
          </Button>
          {expense.payee.has_rut ? (
            <Button color='primary' variant='text' size='small' type='button' onClick={onViewRut}>
              {t('payments:admin.expenses.cuenta.viewRut')}
            </Button>
          ) : null}
        </div>
      )}
    </section>
  );
}
