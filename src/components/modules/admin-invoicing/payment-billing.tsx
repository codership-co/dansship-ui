import { Button } from 'polpo/components';
import { type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@components/ui';

import type { BillablePayment, BillingStatus } from '@core/api';

const STATUS_VARIANT: Record<BillingStatus, NonNullable<ComponentProps<typeof Badge>['variant']>> = {
  pending: 'outlineWarning',
  invoiced: 'outlineActive',
  excluded: 'outlineNeutral',
};

export function BillingStatusBadge({ billing }: { billing: BillablePayment }) {
  const { t } = useTranslation();
  const detail =
    billing.billing_status === 'invoiced'
      ? billing.invoice_number
      : billing.exclusion_kind === 'manual'
        ? billing.exclusion_reason
        : billing.exclusion_kind
          ? t(`admin:invoicing.exclusionKinds.${billing.exclusion_kind}`)
          : null;

  return (
    <div className='grid justify-items-start gap-0.5'>
      <Badge size='small' variant={STATUS_VARIANT[billing.billing_status]}>
        {t(`admin:invoicing.status.${billing.billing_status}`)}
      </Badge>
      {detail ? <span className='text-xs text-muted-foreground'>{detail}</span> : null}
    </div>
  );
}

interface PaymentBillingSectionProps {
  billing: BillablePayment;
  onRegister: () => void;
  onExclude: () => void;
  onInclude: () => void;
}

/** Invoicing part of a payment's detail. */
export function PaymentBillingSection({ billing, onRegister, onExclude, onInclude }: PaymentBillingSectionProps) {
  const { t } = useTranslation();

  return (
    <section className='grid gap-3 rounded-md border border-border p-3 text-sm'>
      <div className='flex items-start justify-between gap-3'>
        <span className='font-semibold'>{t('admin:invoicing.section.title')}</span>
        <BillingStatusBadge billing={billing} />
      </div>
      {billing.refunded_outside ? (
        <p className='m-0 text-sm text-muted-foreground'>{t('admin:invoicing.refundedOutside')}</p>
      ) : null}
      {billing.billing_status === 'pending' ? (
        <div className='flex flex-wrap gap-2'>
          <Button color='primary' variant='outlined' size='small' type='button' onClick={onRegister}>
            {t('admin:invoicing.actions.register')}
          </Button>
          <Button color='primary' variant='text' size='small' type='button' onClick={onExclude}>
            {t('admin:invoicing.actions.exclude')}
          </Button>
        </div>
      ) : null}
      {billing.exclusion_kind === 'manual' ? (
        <Button color='primary' variant='text' size='small' type='button' onClick={onInclude}>
          {t('admin:invoicing.actions.include')}
        </Button>
      ) : null}
    </section>
  );
}
