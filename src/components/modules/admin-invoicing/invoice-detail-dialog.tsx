import { useTranslation } from 'react-i18next';

import { useInvoicingDates } from './invoicing-format';

import { SpinnerLoader } from '@components/loaders';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@components/ui';
import { DansshipAPI } from '@core/api';
import { formatPrice } from '@helpers';
import { usePromise } from '@hooks';

export function InvoiceDetailDialog({ invoiceId, onClose }: { invoiceId: string; onClose: () => void }) {
  const { t } = useTranslation();
  const dates = useInvoicingDates();
  const { response } = usePromise(() => DansshipAPI.electronicInvoicesAdmin.getInvoice(invoiceId), true, [invoiceId]);
  const invoice = response?.ok ? response.data : undefined;
  const failed = Boolean(response && !response.ok);

  const rows: Array<[string, string | null]> = invoice
    ? [
        ['issuedOn', dates.day(invoice.issued_on)],
        ['buyer', invoice.buyer_name],
        ['document', `${invoice.buyer_document_type} ${invoice.buyer_document_number}`],
        ['email', invoice.buyer_email],
        ['address', invoice.buyer_address],
        ['cufe', invoice.cufe],
        ['note', invoice.note],
        ['creditNote', invoice.credit_note_number],
        ['voidReason', invoice.void_reason],
      ]
    : [];

  return (
    <Dialog open onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent className='max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{t('admin:invoicing.detail.title', { number: invoice?.number ?? '' })}</DialogTitle>
          <DialogDescription>
            {invoice ? t(`admin:invoicing.invoiceStatus.${invoice.status}`) : t('admin:invoicing.detail.loading')}
          </DialogDescription>
        </DialogHeader>

        {failed ? (
          <p role='alert' className='m-0 text-sm'>
            {t('admin:invoicing.loadFailed')}
          </p>
        ) : null}
        {!invoice && !failed ? <SpinnerLoader /> : null}
        {invoice ? (
          <div className='grid gap-4 text-sm'>
            <div className='grid gap-2'>
              {rows
                .filter(([, value]) => value)
                .map(([key, value]) => (
                  <div key={key} className='grid gap-0.5'>
                    <span className='text-muted-foreground'>{t(`admin:invoicing.detail.${key}`)}</span>
                    <span className='break-all'>{value}</span>
                  </div>
                ))}
            </div>
            <div className='grid gap-2'>
              {invoice.lines.map(line => (
                <div key={line.payment_intent_id} className='grid gap-0.5 rounded-md border border-border p-3'>
                  <span className='flex justify-between gap-3'>
                    <span>{line.concept ?? t(`admin:invoicing.purchaseTypes.${line.purchase_type}`)}</span>
                    <span className='font-semibold'>{formatPrice(line.amount, 'COP')}</span>
                  </span>
                  <span className='text-muted-foreground'>{dates.instant(line.paid_at)}</span>
                  {line.adjustment_note ? <span>{line.adjustment_note}</span> : null}
                </div>
              ))}
            </div>
            <p className='m-0 text-right font-semibold'>
              {t('admin:invoicing.register.total', { total: formatPrice(invoice.total, 'COP') })}
            </p>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
