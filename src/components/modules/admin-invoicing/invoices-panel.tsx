import { Button } from 'polpo/components';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { InvoiceDetailDialog } from './invoice-detail-dialog';
import { invoicingErrorMessage } from './invoicing-errors';
import { useInvoicingDates } from './invoicing-format';
import { ListFilters } from './list-filters';
import { TextPromptDialog } from './text-prompt-dialog';
import { useLastPage } from './use-last-page';

import { SectionEmpty } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { ListPagination } from '@components/navigation';
import { Badge, Card } from '@components/ui';
import { DansshipAPI, type ElectronicInvoiceItem, type InvoiceStatus } from '@core/api';
import { formatPrice } from '@helpers';
import { usePromise } from '@hooks';

const PAGE_SIZE = 20;
const ALL = 'all';
const STATUSES: Array<InvoiceStatus> = ['issued', 'voided'];

export function InvoicesPanel() {
  const { t } = useTranslation();
  const dates = useInvoicingDates();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<string>(ALL);
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [toVoid, setToVoid] = useState<ElectronicInvoiceItem | null>(null);

  const { response, isLoading, reFetch } = usePromise(
    () =>
      DansshipAPI.electronicInvoicesAdmin.listInvoices(
        { q: q.trim() || undefined, status: status === ALL ? undefined : (status as InvoiceStatus) },
        page,
        PAGE_SIZE,
      ),
    true,
    [q, status, page],
  );
  const failed = Boolean(response && !response.ok);
  const data = response?.ok ? response.data : undefined;
  const items = data?.items ?? [];

  useLastPage(data, page, PAGE_SIZE, setPage);

  const handleSearch = useCallback((value: string) => {
    setQ(value);
    setPage(1);
  }, []);

  const voidInvoice = async (values: Record<string, string>) => {
    if (!toVoid) return;

    const result = await DansshipAPI.electronicInvoicesAdmin.voidInvoice(toVoid.id, {
      reason: values.reason,
      credit_note_number: values.creditNote,
    });

    if (!result.ok) {
      toast.error(invoicingErrorMessage(t, result.error));

      return;
    }

    toast.success(t('admin:invoicing.void.success'));
    setToVoid(null);
    void reFetch();
  };

  return (
    <div className='@container grid gap-4'>
      <ListFilters
        searchId='invoicing-invoices-search'
        searchLabel={t('admin:invoicing.filters.invoice')}
        searchPlaceholder={t('admin:invoicing.filters.invoicePlaceholder')}
        search={q}
        onSearch={handleSearch}
        selects={[
          {
            name: 'status',
            label: t('admin:invoicing.filters.status'),
            value: status,
            options: [
              { value: ALL, label: t('admin:invoicing.filters.all') },
              ...STATUSES.map(value => ({ value, label: t(`admin:invoicing.invoiceStatus.${value}`) })),
            ],
            onChange: value => {
              setStatus(value);
              setPage(1);
            },
          },
        ]}
      />

      {failed ? (
        <div role='alert' className='grid justify-items-center gap-3 py-6 text-center'>
          <p className='m-0 text-sm text-muted-foreground'>{t('admin:invoicing.loadFailed')}</p>
          <Button color='primary' variant='outlined' type='button' onClick={() => void reFetch()}>
            {t('admin:invoicing.retry')}
          </Button>
        </div>
      ) : isLoading && !data ? (
        <SpinnerLoader />
      ) : items.length === 0 ? (
        <SectionEmpty message={t('admin:invoicing.invoicesEmpty')} />
      ) : (
        <>
          <div className='grid gap-3 @3xl:grid-cols-2'>
            {items.map(item => (
              <Card key={item.id} className='gap-3 border-border bg-background-paper p-4'>
                <div className='flex items-start justify-between gap-3'>
                  <div className='grid gap-0.5'>
                    <span className='font-semibold'>{item.number}</span>
                    <span className='text-sm'>{item.buyer_name}</span>
                    <span className='text-sm text-muted-foreground'>
                      {item.buyer_document_type} {item.buyer_document_number}
                    </span>
                  </div>
                  <Badge size='small' variant={item.status === 'issued' ? 'outlineActive' : 'outlineNeutral'}>
                    {t(`admin:invoicing.invoiceStatus.${item.status}`)}
                  </Badge>
                </div>
                <div className='flex items-end justify-between gap-3 text-sm'>
                  <span className='text-muted-foreground'>
                    {dates.day(item.issued_on)} · {t('admin:invoicing.paymentsCount', { count: item.payments_count })}
                  </span>
                  <span className='font-semibold'>{formatPrice(item.total, 'COP')}</span>
                </div>
                <div className='flex flex-wrap gap-2'>
                  <Button
                    color='primary'
                    variant='outlined'
                    size='small'
                    type='button'
                    onClick={() => setOpenId(item.id)}
                  >
                    {t('admin:invoicing.actions.detail')}
                  </Button>
                  {item.status === 'issued' ? (
                    <Button color='alert' variant='text' size='small' type='button' onClick={() => setToVoid(item)}>
                      {t('admin:invoicing.actions.void')}
                    </Button>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
          <ListPagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />
        </>
      )}

      {openId ? <InvoiceDetailDialog invoiceId={openId} onClose={() => setOpenId(null)} /> : null}

      {toVoid ? (
        <TextPromptDialog
          title={t('admin:invoicing.void.title', { number: toVoid.number })}
          description={t('admin:invoicing.void.description')}
          fields={[
            { name: 'creditNote', label: t('admin:invoicing.void.creditNote') },
            { name: 'reason', label: t('admin:invoicing.void.reason') },
          ]}
          confirmLabel={t('admin:invoicing.void.confirm')}
          confirmColor='alert'
          onClose={() => setToVoid(null)}
          onConfirm={voidInvoice}
        />
      ) : null}
    </div>
  );
}
