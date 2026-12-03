import { Button } from 'polpo/components';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';

import {
  BillingStatusBadge,
  invoicingErrorMessage,
  ListFilters,
  PaymentBillingSection,
  RegisterInvoiceDialog,
  TextPromptDialog,
  useInvoicingDates,
  useLastPage,
} from '../admin-invoicing';
import { buildMonthKeys, formatMonthLabel, parseMonthKey } from '../admin-payroll/adjustment-months';
import { Tile } from '../admin-payroll/payroll-summary';

import { AdminPaymentReviewModal } from './admin-payment-review-modal';
import { PURCHASE_TYPE_OPTIONS, STATUS_OPTIONS } from './payment-filter-options';

import { SectionEmpty } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { PaymentStatusBadge } from '@components/modules';
import { ListPagination } from '@components/navigation';
import { Badge, Card, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { usePermissions } from '@contexts';
import {
  DansshipAPI,
  PaymentStatus,
  type AdminPaymentItem,
  type AdminPaymentReviewPayload,
  type BillablePayment,
  type BillingStatus,
  type PaymentIntent,
  type PurchaseType,
} from '@core/api';
import { PageURLS } from '@core/constants';
import { PERMISSION } from '@core/permissions';
import {
  formatPrice,
  paymentMethodLabelKey,
  paymentPurchaseLabel,
  purchaseTypeLabel,
  purchaseTypeLabelKey,
} from '@helpers';
import { useCallablePromise, useDateLocale, useLinkedPaymentReview, usePromise } from '@hooks';

const PAGE_SIZE = 20;
const ALL = 'all';
const BILLING_STATUSES: Array<BillingStatus> = ['pending', 'invoiced', 'excluded'];

function Person({ item, withDocument }: { item: AdminPaymentItem; withDocument: boolean }) {
  const { t } = useTranslation();
  const { full_name, document_type, document_number } = item.person;

  return (
    <div className='grid gap-0.5'>
      <Link to={PageURLS.admin.userDetails(item.user_id)} viewTransition className='text-primary underline'>
        {full_name}
      </Link>
      <span className='text-sm text-muted-foreground'>
        {!withDocument
          ? item.user?.human_identifier
          : document_number
            ? `${document_type ?? ''} ${document_number}`.trim()
            : t('admin:invoicing.noDocument')}
      </span>
    </div>
  );
}

function Purchase({ item }: { item: AdminPaymentItem }) {
  const { t } = useTranslation();

  return (
    <div className='grid gap-0.5'>
      <span>{item.billing?.concept ?? paymentPurchaseLabel(item)}</span>
      <span className='flex flex-wrap items-center gap-2 text-sm text-muted-foreground'>
        {t(purchaseTypeLabelKey(item.purchase_type), { defaultValue: purchaseTypeLabel(item.purchase_type) })}
        {item.is_gift ? (
          <Badge variant='outlineTertiary' size='small'>
            {t('payments:admin.giftBadge')}
          </Badge>
        ) : null}
        {item.is_duo ? (
          <Badge variant='outlineTertiary' size='small'>
            {t('payments:admin.duoBadge')}
          </Badge>
        ) : null}
      </span>
    </div>
  );
}

/** Payments with their review and invoicing state. Invoicing needs its own permission. */
export function AdminPaymentsPanel() {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const dates = useInvoicingDates();
  const canInvoice = usePermissions({ andPermissions: [PERMISSION.ELECTRONIC_INVOICE_MANAGE] });
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<string>(ALL);
  const [billingStatus, setBillingStatus] = useState<string>(ALL);
  const [type, setType] = useState<string>(ALL);
  const [month, setMonth] = useState(ALL);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<{ intent: PaymentIntent; billing: BillablePayment | null } | null>(null);
  const [toRegister, setToRegister] = useState<BillablePayment | null>(null);
  const [toExclude, setToExclude] = useState<BillablePayment | null>(null);
  // A row the admin already opened wins over a linked payment that loads later.
  const { clearLinkedPayment } = useLinkedPaymentReview(payment =>
    setSelected(current => current ?? { intent: payment, billing: payment.billing ?? null }),
  );

  const { response, isLoading, reFetch } = usePromise(
    () =>
      DansshipAPI.paymentsAdmin.getAdminPaymentsPage(
        {
          q: q.trim() || undefined,
          status: status === ALL ? undefined : (status as PaymentStatus),
          purchase_type: type === ALL ? undefined : (type as PurchaseType),
          billing_status: billingStatus === ALL ? undefined : (billingStatus as BillingStatus),
          month: month === ALL ? undefined : month,
        },
        page,
        PAGE_SIZE,
      ),
    true,
    [q, status, type, billingStatus, month, page],
  );
  const failed = Boolean(response && !response.ok);
  const data = response?.ok ? response.data : undefined;
  const items = data?.items ?? [];

  useLastPage(data, page, PAGE_SIZE, setPage);

  const { call: reviewPayment, isLoading: isReviewing } = useCallablePromise(
    (id: string, payload: AdminPaymentReviewPayload) => DansshipAPI.paymentsAdmin.reviewPayment(id, payload),
  );

  const handleSearch = useCallback((value: string) => {
    setQ(value);
    setPage(1);
  }, []);

  const filterBy = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  const closeDetail = () => {
    setSelected(null);
    clearLinkedPayment();
  };

  const review = async (id: string, payload: AdminPaymentReviewPayload) => {
    const { ok } = await reviewPayment(id, payload);

    if (!ok) {
      toast.error(t('payments:admin.reviewFailedDesc'));

      return;
    }

    toast.success(t('payments:admin.reviewSuccess'));
    await reFetch();
  };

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

  const include = async (billing: BillablePayment) => {
    const result = await DansshipAPI.electronicInvoicesAdmin.removeExclusion(billing.payment_intent_id);

    if (!result.ok) {
      toast.error(invoicingErrorMessage(t, result.error));

      return;
    }

    toast.success(t('admin:invoicing.exclude.removed'));
    void reFetch();
  };

  const open = (item: AdminPaymentItem) => setSelected({ intent: item, billing: item.billing });
  const openLabel = (item: AdminPaymentItem) =>
    item.status === PaymentStatus.PENDING_MANUAL_REVIEW ? t('payments:admin.review') : t('payments:admin.view');
  const all = { value: ALL, label: t('admin:invoicing.filters.all') };
  const summary = data?.summary;
  const billing = canInvoice ? selected?.billing : null;

  return (
    <div className='@container grid gap-4'>
      <div className='grid gap-3 @3xl:grid-cols-2'>
        <Tile
          label={t('payments:admin.summary.review')}
          value={summary ? t('admin:invoicing.paymentsCount', { count: summary.review_count }) : '—'}
          detail={summary ? formatPrice(summary.review_amount, 'COP') : undefined}
        />
        {canInvoice ? (
          <Tile
            label={t('admin:invoicing.summary.pending')}
            value={summary ? formatPrice(summary.pending_invoice_amount ?? 0, 'COP') : '—'}
            detail={
              summary ? t('admin:invoicing.paymentsCount', { count: summary.pending_invoice_count ?? 0 }) : undefined
            }
          />
        ) : null}
      </div>

      <ListFilters
        searchId='payments-search'
        searchLabel={t('admin:invoicing.filters.person')}
        searchPlaceholder={t('admin:invoicing.filters.personPlaceholder')}
        search={q}
        onSearch={handleSearch}
        selects={[
          {
            name: 'status',
            label: t('payments:admin.filter.paymentStatus'),
            value: status,
            options: STATUS_OPTIONS.map(option => ({ value: option.value, label: t(option.labelKey) })),
            onChange: filterBy(setStatus),
          },
          ...(canInvoice
            ? [
                {
                  name: 'billing',
                  label: t('admin:invoicing.filters.billing'),
                  value: billingStatus,
                  options: [
                    all,
                    ...BILLING_STATUSES.map(value => ({ value, label: t(`admin:invoicing.status.${value}`) })),
                  ],
                  onChange: filterBy(setBillingStatus),
                },
              ]
            : []),
          {
            name: 'type',
            label: t('payments:admin.filter.type'),
            value: type,
            options: PURCHASE_TYPE_OPTIONS.map(option => ({ value: option.value, label: t(option.labelKey) })),
            onChange: filterBy(setType),
          },
          {
            name: 'month',
            label: t('payments:admin.filter.month'),
            value: month,
            options: [
              all,
              ...buildMonthKeys()
                // Nothing is paid in a future month.
                .slice(1)
                .map(value => {
                  const parsed = parseMonthKey(value);

                  return { value, label: formatMonthLabel(parsed.year, parsed.month, locale) };
                }),
            ],
            onChange: filterBy(setMonth),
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
        <SectionEmpty message={t('admin:invoicing.paymentsEmpty')} />
      ) : (
        <>
          <p className='m-0 text-sm text-muted-foreground'>{t('payments:admin.total', { count: data?.total ?? 0 })}</p>
          <div className='hidden overflow-hidden rounded-xl border border-border bg-background-paper @4xl:block'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin:invoicing.table.person')}</TableHead>
                  <TableHead>{t('payments:admin.table.purchase')}</TableHead>
                  <TableHead>{t('payments:admin.table.date')}</TableHead>
                  <TableHead>{t('payments:methodLabel')}</TableHead>
                  <TableHead>{t('payments:admin.table.received')}</TableHead>
                  <TableHead>{t('payments:admin.table.payment')}</TableHead>
                  {canInvoice ? <TableHead>{t('admin:invoicing.section.title')}</TableHead> : null}
                  <TableHead>{t('admin:invoicing.table.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map(item => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Person item={item} withDocument={canInvoice} />
                    </TableCell>
                    <TableCell>
                      <Purchase item={item} />
                    </TableCell>
                    <TableCell>{dates.instant(item.effective_at)}</TableCell>
                    <TableCell>{t(paymentMethodLabelKey(item.payment_method_type))}</TableCell>
                    <TableCell>{formatPrice(item.amount, item.currency)}</TableCell>
                    <TableCell>
                      <PaymentStatusBadge status={item.status} />
                    </TableCell>
                    {canInvoice ? (
                      <TableCell>{item.billing ? <BillingStatusBadge billing={item.billing} /> : '—'}</TableCell>
                    ) : null}
                    <TableCell>
                      <Button color='primary' variant='outlined' size='small' type='button' onClick={() => open(item)}>
                        {openLabel(item)}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className='grid gap-3 @4xl:hidden'>
            {items.map(item => (
              <Card key={item.id} className='gap-3 border-border bg-background-paper p-4'>
                <div className='flex items-start justify-between gap-3'>
                  <Person item={item} withDocument={canInvoice} />
                  <span className='font-semibold'>{formatPrice(item.amount, item.currency)}</span>
                </div>
                <div className='flex items-end justify-between gap-3 text-sm'>
                  <Purchase item={item} />
                  <span className='text-muted-foreground'>{dates.instant(item.effective_at)}</span>
                </div>
                <div className='flex flex-wrap items-start gap-2'>
                  <PaymentStatusBadge status={item.status} />
                  {canInvoice && item.billing ? <BillingStatusBadge billing={item.billing} /> : null}
                </div>
                <Button color='primary' variant='outlined' size='small' type='button' onClick={() => open(item)}>
                  {openLabel(item)}
                </Button>
              </Card>
            ))}
          </div>

          <ListPagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />
        </>
      )}

      <AdminPaymentReviewModal
        open={Boolean(selected)}
        intent={selected?.intent ?? null}
        onOpenChange={isOpen => {
          if (!isOpen) closeDetail();
        }}
        onReview={review}
        isReviewing={isReviewing}
        onSynced={() => void reFetch()}
      >
        {billing ? (
          <PaymentBillingSection
            billing={billing}
            onRegister={() => {
              closeDetail();
              setToRegister(billing);
            }}
            onExclude={() => {
              closeDetail();
              setToExclude(billing);
            }}
            onInclude={() => {
              closeDetail();
              void include(billing);
            }}
          />
        ) : null}
      </AdminPaymentReviewModal>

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
