import { Button } from 'polpo/components';
import { type ComponentProps, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { buildMonthKeys, formatMonthLabel, parseMonthKey } from '../admin-payroll/adjustment-months';
import { Tile } from '../admin-payroll/payroll-summary';

import { invoicingErrorMessage } from './invoicing-errors';
import { useInvoicingDates } from './invoicing-format';
import { ListFilters } from './list-filters';
import { RegisterInvoiceDialog } from './register-invoice-dialog';
import { TextPromptDialog } from './text-prompt-dialog';
import { useLastPage } from './use-last-page';

import { SectionEmpty } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { ListPagination } from '@components/navigation';
import { Badge, Card, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { DansshipAPI, type BillablePayment, type BillingStatus } from '@core/api';
import { formatPrice } from '@helpers';
import { useDateLocale, usePromise } from '@hooks';

const PAGE_SIZE = 20;
const ALL = 'all';
const STATUSES: Array<BillingStatus> = ['pending', 'invoiced', 'excluded'];
const STATUS_VARIANT: Record<BillingStatus, NonNullable<ComponentProps<typeof Badge>['variant']>> = {
  pending: 'outlineWarning',
  invoiced: 'outlineActive',
  excluded: 'outlineNeutral',
};

interface RowActions {
  onRegister: (item: BillablePayment) => void;
  onExclude: (item: BillablePayment) => void;
  onInclude: (item: BillablePayment) => void;
}

function Person({ item }: { item: BillablePayment }) {
  const { t } = useTranslation();

  return (
    <div className='grid gap-0.5'>
      <span className='font-medium'>{item.full_name}</span>
      <span className='text-sm text-muted-foreground'>
        {item.document_number
          ? `${item.document_type ?? ''} ${item.document_number}`.trim()
          : t('admin:invoicing.noDocument')}
      </span>
    </div>
  );
}

function Concept({ item }: { item: BillablePayment }) {
  const { t } = useTranslation();

  return (
    <div className='grid gap-0.5'>
      <span>{item.concept ?? t(`admin:invoicing.purchaseTypes.${item.purchase_type}`)}</span>
      {item.refunded_outside ? (
        <span className='text-xs text-muted-foreground'>{t('admin:invoicing.refundedOutside')}</span>
      ) : null}
    </div>
  );
}

function Status({ item }: { item: BillablePayment }) {
  const { t } = useTranslation();
  const detail =
    item.billing_status === 'invoiced'
      ? item.invoice_number
      : item.exclusion_kind === 'manual'
        ? item.exclusion_reason
        : item.exclusion_kind
          ? t(`admin:invoicing.exclusionKinds.${item.exclusion_kind}`)
          : null;

  return (
    <div className='grid justify-items-start gap-0.5'>
      <Badge size='small' variant={STATUS_VARIANT[item.billing_status]}>
        {t(`admin:invoicing.status.${item.billing_status}`)}
      </Badge>
      {detail ? <span className='text-xs text-muted-foreground'>{detail}</span> : null}
    </div>
  );
}

function Actions({ item, onRegister, onExclude, onInclude }: { item: BillablePayment } & RowActions) {
  const { t } = useTranslation();

  if (item.billing_status === 'pending') {
    return (
      <div className='flex flex-wrap gap-2'>
        <Button color='primary' variant='outlined' size='small' type='button' onClick={() => onRegister(item)}>
          {t('admin:invoicing.actions.register')}
        </Button>
        <Button color='primary' variant='text' size='small' type='button' onClick={() => onExclude(item)}>
          {t('admin:invoicing.actions.exclude')}
        </Button>
      </div>
    );
  }

  if (item.exclusion_kind === 'manual') {
    return (
      <Button color='primary' variant='text' size='small' type='button' onClick={() => onInclude(item)}>
        {t('admin:invoicing.actions.include')}
      </Button>
    );
  }

  return null;
}

export function InvoicingPaymentsPanel() {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const dates = useInvoicingDates();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<string>('pending');
  const [month, setMonth] = useState(ALL);
  const [page, setPage] = useState(1);
  const [toRegister, setToRegister] = useState<BillablePayment | null>(null);
  const [toExclude, setToExclude] = useState<BillablePayment | null>(null);

  const { response, isLoading, reFetch } = usePromise(
    () =>
      DansshipAPI.electronicInvoicesAdmin.listPayments(
        {
          q: q.trim() || undefined,
          status: status === ALL ? undefined : (status as BillingStatus),
          month: month === ALL ? undefined : month,
        },
        page,
        PAGE_SIZE,
      ),
    true,
    [q, status, month, page],
  );
  const failed = Boolean(response && !response.ok);
  const data = response?.ok ? response.data : undefined;
  const items = data?.items ?? [];

  useLastPage(data, page, PAGE_SIZE, setPage);

  const handleSearch = useCallback((value: string) => {
    setQ(value);
    setPage(1);
  }, []);

  const exclude = async (values: Record<string, string>) => {
    if (!toExclude) return;

    const result = await DansshipAPI.electronicInvoicesAdmin.excludePayment(toExclude.payment_intent_id, values.reason);

    if (!result.ok) {
      toast.error(invoicingErrorMessage(t, result.error));

      return;
    }

    toast.success(t('admin:invoicing.exclude.success'));
    setToExclude(null);
    void reFetch();
  };

  const include = async (item: BillablePayment) => {
    const result = await DansshipAPI.electronicInvoicesAdmin.removeExclusion(item.payment_intent_id);

    if (!result.ok) {
      toast.error(invoicingErrorMessage(t, result.error));

      return;
    }

    toast.success(t('admin:invoicing.exclude.removed'));
    void reFetch();
  };

  const actions: RowActions = {
    onRegister: setToRegister,
    onExclude: setToExclude,
    onInclude: item => void include(item),
  };

  return (
    <div className='@container grid gap-4'>
      <ListFilters
        searchId='invoicing-payments-search'
        searchLabel={t('admin:invoicing.filters.person')}
        searchPlaceholder={t('admin:invoicing.filters.personPlaceholder')}
        search={q}
        onSearch={handleSearch}
        selects={[
          {
            name: 'status',
            label: t('admin:invoicing.filters.status'),
            value: status,
            options: [
              { value: ALL, label: t('admin:invoicing.filters.all') },
              ...STATUSES.map(value => ({ value, label: t(`admin:invoicing.status.${value}`) })),
            ],
            onChange: value => {
              setStatus(value);
              setPage(1);
            },
          },
          {
            name: 'month',
            label: t('admin:invoicing.filters.month'),
            value: month,
            options: [
              { value: ALL, label: t('admin:invoicing.filters.all') },
              ...buildMonthKeys()
                // Nothing is paid in a future month.
                .slice(1)
                .map(value => {
                  const parsed = parseMonthKey(value);

                  return { value, label: formatMonthLabel(parsed.year, parsed.month, locale) };
                }),
            ],
            onChange: value => {
              setMonth(value);
              setPage(1);
            },
          },
        ]}
      />

      <Tile
        label={t('admin:invoicing.summary.pending')}
        value={data ? formatPrice(data.summary.pending_amount, 'COP') : '—'}
        detail={data ? t('admin:invoicing.summary.pendingCount', { count: data.summary.pending_count }) : undefined}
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
        <SectionEmpty message={t('admin:invoicing.paymentsEmpty')} />
      ) : (
        <>
          <div className='hidden overflow-hidden rounded-xl border border-border bg-background-paper @3xl:block'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin:invoicing.table.person')}</TableHead>
                  <TableHead>{t('admin:invoicing.table.concept')}</TableHead>
                  <TableHead>{t('admin:invoicing.table.paidAt')}</TableHead>
                  <TableHead>{t('admin:invoicing.table.amount')}</TableHead>
                  <TableHead>{t('admin:invoicing.table.status')}</TableHead>
                  <TableHead>{t('admin:invoicing.table.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map(item => (
                  <TableRow key={item.payment_intent_id}>
                    <TableCell>
                      <Person item={item} />
                    </TableCell>
                    <TableCell>
                      <Concept item={item} />
                    </TableCell>
                    <TableCell>{dates.instant(item.paid_at)}</TableCell>
                    <TableCell>{formatPrice(item.amount, 'COP')}</TableCell>
                    <TableCell>
                      <Status item={item} />
                    </TableCell>
                    <TableCell>
                      <Actions item={item} {...actions} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className='grid gap-3 @3xl:hidden'>
            {items.map(item => (
              <Card key={item.payment_intent_id} className='gap-3 border-border bg-background-paper p-4'>
                <div className='flex items-start justify-between gap-3'>
                  <Person item={item} />
                  <Status item={item} />
                </div>
                <div className='flex items-end justify-between gap-3 text-sm'>
                  <Concept item={item} />
                  <div className='grid text-right'>
                    <span className='font-semibold'>{formatPrice(item.amount, 'COP')}</span>
                    <span className='text-muted-foreground'>{dates.instant(item.paid_at)}</span>
                  </div>
                </div>
                <Actions item={item} {...actions} />
              </Card>
            ))}
          </div>

          <ListPagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />
        </>
      )}

      {toRegister ? (
        <RegisterInvoiceDialog
          payment={toRegister}
          onClose={() => setToRegister(null)}
          onSaved={() => {
            setToRegister(null);
            void reFetch();
          }}
        />
      ) : null}

      {toExclude ? (
        <TextPromptDialog
          title={t('admin:invoicing.exclude.title')}
          description={t('admin:invoicing.exclude.description', { name: toExclude.full_name })}
          fields={[{ name: 'reason', label: t('admin:invoicing.exclude.reason') }]}
          confirmLabel={t('admin:invoicing.exclude.confirm')}
          onClose={() => setToExclude(null)}
          onConfirm={exclude}
        />
      ) : null}
    </div>
  );
}
