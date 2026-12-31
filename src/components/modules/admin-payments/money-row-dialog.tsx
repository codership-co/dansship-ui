import { Button } from 'polpo/components';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useInvoicingDates } from '../admin-invoicing';

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@components/ui';
import { DansshipAPI, PaymentStatus, type AdminPaymentRow } from '@core/api';
import { formatPrice } from '@helpers';
import { usePromise } from '@hooks';

interface MoneyRowDialogProps {
  row: AdminPaymentRow;
  onClose: () => void;
  /** Only for an other income that can still be voided. */
  onVoid?: () => void;
  /** Extra section, e.g. invoicing. */
  children?: ReactNode;
}

/** Read-only detail of money that moved outside the app: an other income or an outside refund. */
export function MoneyRowDialog({ row, onClose, onVoid, children }: MoneyRowDialogProps) {
  const { t } = useTranslation();
  const dates = useInvoicingDates();
  const isRefund = row.kind === 'outside_refund';
  const income = isRefund ? null : row.other_income;
  const email = isRefund ? row.email : row.user?.human_identifier;

  const hasProof = Boolean(income && !isRefund && row.proof_url);
  const { response: proofResponse } = usePromise(
    () => DansshipAPI.paymentsAdmin.getAdminPaymentProofViewUrl(row.id),
    hasProof,
    [row.id],
  );
  const proofUrl = proofResponse?.ok ? proofResponse.data?.view_url : undefined;

  const proof = proofUrl ? (
    <a href={proofUrl} target='_blank' rel='noreferrer' className='text-primary underline'>
      {t('payments:admin.viewProof')}
    </a>
  ) : hasProof ? (
    t(proofResponse ? 'payments:admin.income.detail.proofFailed' : 'admin:invoicing.detail.loading')
  ) : income?.missing_support ? (
    t('payments:admin.income.missingSupport')
  ) : null;
  const status = isRefund
    ? t('payments:admin.income.returned')
    : row.status === PaymentStatus.CANCELLED
      ? t('payments:admin.income.voided')
      : t(`payments:status.${row.status}`);

  const details: Array<[string, ReactNode]> = [
    ['person', [row.person.full_name, email].filter(Boolean).join(' · ')],
    ['event', isRefund ? row.event_name : null],
    ['description', income?.description],
    ['type', income?.income_type_name],
    [
      'channel',
      isRefund
        ? t('payments:admin.income.outsideApp')
        : income
          ? t(`payments:admin.income.channel.${income.channel}`)
          : null,
    ],
    ['boldReference', income?.bold_reference],
    ['proof', proof],
    ['date', dates.instant(row.effective_at)],
    ['amount', formatPrice(row.amount, 'COP')],
    ['status', status],
    ['reason', income?.void_reason],
    ['registeredBy', income?.registered_by],
  ];

  return (
    <Dialog open onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent aria-describedby={undefined} className='max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>
            {isRefund ? t('payments:admin.income.detail.refundTitle') : t('payments:purchaseType.other_income')}
          </DialogTitle>
        </DialogHeader>
        <dl className='m-0 grid gap-1 rounded-md border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700'>
          {details.map(([key, value]) =>
            value ? (
              <div key={key} className='break-words'>
                <dt className='inline font-medium'>{t(`payments:admin.income.detail.${key}`)}:</dt>{' '}
                <dd className='m-0 inline'>{value}</dd>
              </div>
            ) : null,
          )}
        </dl>
        {children}
        <DialogFooter>
          {onVoid ? (
            <Button color='alert' variant='text' type='button' onClick={onVoid}>
              {t('payments:admin.income.detail.void')}
            </Button>
          ) : null}
          <Button color='primary' variant='solid' type='button' onClick={onClose}>
            {t('payments:admin.income.detail.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
