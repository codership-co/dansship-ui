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
import { incomeErrorMessage } from './income-errors';
import { MoneyRowDialog } from './money-row-dialog';
import { adminPaymentTypeOptions, COLLABORATION_TYPE, STATUS_OPTIONS } from './payment-filter-options';
import { RegisterIncomeDialog } from './register-income-dialog';

import { SectionEmpty } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { PaymentStatusBadge } from '@components/modules';
import { ListPagination } from '@components/navigation';
import { Badge, Card, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { usePermissions } from '@contexts';
import {
  DansshipAPI,
  PaymentStatus,
  type AdminPaymentReviewPayload,
  type AdminPaymentRow,
  type AdminPaymentType,
  type BillablePayment,
  type BillingStatus,
  type PaymentIntent,
} from '@core/api';
import { PageURLS } from '@core/constants';
import { PERMISSION } from '@core/permissions';
import {
  cn,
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

function Person({ item, withDocument }: { item: AdminPaymentRow; withDocument: boolean }) {
  const { t } = useTranslation();
  const { full_name, document_type, document_number } = item.person;

  return (
    <div className='grid gap-0.5'>
      {item.user_id ? (
        <Link to={PageURLS.admin.userDetails(item.user_id)} viewTransition className='text-primary underline'>
          {full_name}
        </Link>
      ) : (
        <span>{full_name}</span>
      )}
      <span className='text-sm text-muted-foreground'>
        {!item.user_id
          ? t('payments:admin.income.noAccount')
          : !withDocument
            ? item.kind === 'outside_refund'
              ? item.email
              : item.user?.human_identifier
            : document_number
              ? `${document_type ?? ''} ${document_number}`.trim()
              : t('admin:invoicing.noDocument')}
      </span>
    </div>
  );
}

function Purchase({ item }: { item: AdminPaymentRow }) {
  const { t } = useTranslation();

  if (item.kind === 'outside_refund') {
    return (
      <div className='grid gap-0.5'>
        <span>{item.event_name}</span>
        <span className='text-sm text-muted-foreground'>{t('payments:purchaseType.outside_refund')}</span>
      </div>
    );
  }

  const { other_income: income } = item;
  const type = t(purchaseTypeLabelKey(item.purchase_type), { defaultValue: purchaseTypeLabel(item.purchase_type) });

  return (
    <div className='grid gap-0.5'>
      <span>{income?.description ?? item.billing?.concept ?? paymentPurchaseLabel(item)}</span>
      <span className='flex flex-wrap items-center gap-2 text-sm text-muted-foreground'>
        {income ? `${type} · ${income.income_type_name}` : type}
        {income?.missing_support ? (
          <Badge variant='outlineTertiary' size='small'>
            {t('payments:admin.income.missingSupport')}
          </Badge>
        ) : null}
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

function Method({ item }: { item: AdminPaymentRow }) {
  const { t } = useTranslation();

  if (item.kind === 'outside_refund') return t('payments:admin.income.outsideApp');

  return item.other_income
    ? t(`payments:admin.income.channel.${item.other_income.channel}`)
    : t(paymentMethodLabelKey(item.payment_method_type));
}

function Status({ item }: { item: AdminPaymentRow }) {
  const { t } = useTranslation();

  if (item.kind === 'outside_refund') return <Badge variant='secondary'>{t('payments:admin.income.returned')}</Badge>;

  if (item.other_income && item.status === PaymentStatus.CANCELLED) {
    return <Badge variant='destructive'>{t('payments:admin.income.voided')}</Badge>;
  }

  return <PaymentStatusBadge status={item.status} />;
}

// One signup may have two outside refunds, each on its own day.
const rowKey = (item: AdminPaymentRow) => `${item.id}-${item.effective_at}`;

const billingOf = (item: AdminPaymentRow) => (item.kind === 'outside_refund' ? null : item.billing);

/**
 * Payments with their review and invoicing state, other income and outside refunds.
 * Invoicing and finance need their own permissions.
 */
export function AdminPaymentsPanel() {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const dates = useInvoicingDates();
  const canInvoice = usePermissions({ andPermissions: [PERMISSION.ELECTRONIC_INVOICE_MANAGE] });
  const canManageFinance = usePermissions({ andPermissions: [PERMISSION.FINANCE_MANAGE] });
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<string>(ALL);
  const [billingStatus, setBillingStatus] = useState<string>(ALL);
  const [type, setType] = useState<string>(ALL);
  const [month, setMonth] = useState(ALL);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<{ intent: PaymentIntent; billing: BillablePayment | null } | null>(null);
  const [toRegister, setToRegister] = useState<BillablePayment | null>(null);
  const [toExclude, setToExclude] = useState<BillablePayment | null>(null);
  const [moneyRow, setMoneyRow] = useState<AdminPaymentRow | null>(null);
  const [toVoid, setToVoid] = useState<AdminPaymentRow | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const isCollaboration = type === COLLABORATION_TYPE;
  // A row the admin already opened wins over a linked payment that loads later.
  const { clearLinkedPayment } = useLinkedPaymentReview(payment =>
    setSelected(current => current ?? { intent: payment, billing: payment.billing ?? null }),
  );

  const { response, isLoading, reFetch } = usePromise(
    () =>
      DansshipAPI.paymentsAdmin.getAdminPayments(
        {
          q: q.trim() || undefined,
          status: status === ALL ? undefined : (status as PaymentStatus),
          purchase_type: type === ALL ? undefined : (type as AdminPaymentType),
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

  const voidIncome = async (values: Record<string, string>) => {
    if (!toVoid) return;

    const result = await DansshipAPI.financeAdmin.voidOtherIncome(toVoid.id, values.reason);

    if (!result.ok) {
      toast.error(incomeErrorMessage(t, result.error));

      return;
    }

    toast.success(t('payments:admin.income.void.success'));
    setToVoid(null);
    void reFetch();
  };

  const download = async () => {
    setIsDownloading(true);

    try {
      await DansshipAPI.financeAdmin.downloadIncome({
        q: q.trim() || undefined,
        purchase_type: type === ALL ? undefined : type,
        month: month === ALL ? undefined : month,
      });
    } catch {
      toast.error(t('payments:admin.income.downloadFailed'));
    } finally {
      setIsDownloading(false);
    }
  };

  const changeType = (value: string) => {
    // The money of a collaborator is never invoiced: its filter is hidden.
    if (value === COLLABORATION_TYPE) setBillingStatus(ALL);

    filterBy(setType)(value);
  };

  const open = (item: AdminPaymentRow) =>
    item.kind === 'outside_refund' || item.other_income
      ? setMoneyRow(item)
      : setSelected({ intent: item, billing: item.billing });
  const openLabel = (item: AdminPaymentRow) =>
    item.kind !== 'outside_refund' && item.status === PaymentStatus.PENDING_MANUAL_REVIEW
      ? t('payments:admin.review')
      : t('payments:admin.view');
  const all = { value: ALL, label: t('admin:invoicing.filters.all') };
  const summary = data?.summary;
  const billing = canInvoice ? selected?.billing : null;
  const moneyBilling = canInvoice && moneyRow ? billingOf(moneyRow) : null;
  const canVoid =
    moneyRow?.kind === 'payment' &&
    moneyRow.status === PaymentStatus.APPROVED &&
    moneyRow.billing?.billing_status !== 'invoiced';
  const monthLabel = (value: string) => {
    const parsed = parseMonthKey(value);

    return formatMonthLabel(parsed.year, parsed.month, locale);
  };
  const billingSection = (payment: BillablePayment, close: () => void) => (
    <PaymentBillingSection
      billing={payment}
      onRegister={() => {
        close();
        setToRegister(payment);
      }}
      onExclude={() => {
        close();
        setToExclude(payment);
      }}
      onInclude={() => {
        close();
        void include(payment);
      }}
    />
  );

  return (
    <div className='@container grid gap-4'>
      {isCollaboration ? (
        <p role='status' className='m-0 rounded-md border border-warning bg-warning/10 px-4 py-3 text-sm'>
          {t('payments:admin.income.collaborationNotice')}
        </p>
      ) : (
        <div className={cn('grid gap-3 @3xl:grid-cols-2', canInvoice && canManageFinance && '@4xl:grid-cols-3')}>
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
          {canManageFinance ? (
            <Tile
              label={
                month === ALL
                  ? t('payments:admin.income.summary')
                  : t('payments:admin.income.summaryMonth', { month: monthLabel(month) })
              }
              value={summary ? formatPrice(summary.income ?? 0, 'COP') : '—'}
            >
              <Button
                color='primary'
                variant='outlined'
                size='small'
                type='button'
                className='mt-2 justify-self-start self-start'
                disabled={isDownloading || !summary}
                onClick={() => void download()}
              >
                {t('payments:admin.income.download')}
              </Button>
            </Tile>
          ) : null}
        </div>
      )}

      {canManageFinance ? (
        <div className='flex justify-end'>
          <Button color='primary' variant='solid' type='button' onClick={() => setIsRegistering(true)}>
            {t('payments:admin.income.register')}
          </Button>
        </div>
      ) : null}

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
          ...(canInvoice && !isCollaboration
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
            options: adminPaymentTypeOptions(canManageFinance).map(option => ({
              value: option.value,
              label: t(option.labelKey),
            })),
            onChange: changeType,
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
                .map(value => ({ value, label: monthLabel(value) })),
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
                  <TableRow key={rowKey(item)}>
                    <TableCell>
                      <Person item={item} withDocument={canInvoice} />
                    </TableCell>
                    <TableCell>
                      <Purchase item={item} />
                    </TableCell>
                    <TableCell>{dates.instant(item.effective_at)}</TableCell>
                    <TableCell>
                      <Method item={item} />
                    </TableCell>
                    <TableCell>{formatPrice(item.amount, 'COP')}</TableCell>
                    <TableCell>
                      <Status item={item} />
                    </TableCell>
                    {canInvoice ? (
                      <TableCell>{billingOf(item) ? <BillingStatusBadge billing={billingOf(item)!} /> : '—'}</TableCell>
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
              <Card key={rowKey(item)} className='gap-3 border-border bg-background-paper p-4'>
                <div className='flex items-start justify-between gap-3'>
                  <Person item={item} withDocument={canInvoice} />
                  <span className='font-semibold'>{formatPrice(item.amount, 'COP')}</span>
                </div>
                <div className='flex items-end justify-between gap-3 text-sm'>
                  <Purchase item={item} />
                  <span className='text-muted-foreground'>{dates.instant(item.effective_at)}</span>
                </div>
                <div className='flex flex-wrap items-start gap-2'>
                  <Status item={item} />
                  {canInvoice && billingOf(item) ? <BillingStatusBadge billing={billingOf(item)!} /> : null}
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
        {billing ? billingSection(billing, closeDetail) : null}
      </AdminPaymentReviewModal>

      {moneyRow ? (
        <MoneyRowDialog
          row={moneyRow}
          onClose={() => setMoneyRow(null)}
          onVoid={
            canVoid && canManageFinance
              ? () => {
                  setMoneyRow(null);
                  setToVoid(moneyRow);
                }
              : undefined
          }
        >
          {moneyBilling ? billingSection(moneyBilling, () => setMoneyRow(null)) : null}
        </MoneyRowDialog>
      ) : null}

      {isRegistering ? (
        <RegisterIncomeDialog
          onClose={() => setIsRegistering(false)}
          onSaved={() => {
            setIsRegistering(false);
            void reFetch();
          }}
        />
      ) : null}

      {toVoid ? (
        <TextPromptDialog
          title={t('payments:admin.income.void.title')}
          description={t('payments:admin.income.void.description', {
            name: toVoid.person.full_name,
            amount: formatPrice(toVoid.amount, 'COP'),
          })}
          fields={[{ name: 'reason', label: t('payments:admin.income.void.reason') }]}
          confirmLabel={t('payments:admin.income.void.confirm')}
          confirmColor='alert'
          onClose={() => setToVoid(null)}
          onConfirm={voidIncome}
        />
      ) : null}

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
