import { Button } from 'polpo/components';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { ListFilters, useInvoicingDates, useLastPage } from '../admin-invoicing';
import { buildMonthKeys, formatMonthLabel, parseMonthKey } from '../admin-payroll/adjustment-months';
import { Tile } from '../admin-payroll/payroll-summary';

import { ExpenseDetailDialog } from './expense-detail-dialog';
import { ExpenseStateBadge } from './expense-state-badge';
import { RegisterExpenseDialog } from './register-expense-dialog';

import { SectionEmpty } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { ListPagination } from '@components/navigation';
import { Badge, Card, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { DansshipAPI, type ExpenseQuery, type ExpenseRow, type ExpenseStateFilter } from '@core/api';
import { PageURLS } from '@core/constants';
import { formatPrice } from '@helpers';
import { useDateLocale, usePromise } from '@hooks';

const PAGE_SIZE = 20;
const ALL = 'all';
/** Type filter of the money paid in Nómina, which has no expense type. */
const PAYROLL = 'payroll';
const STATES: Array<ExpenseStateFilter> = ['owed', 'overdue', 'to_reimburse', 'paid', 'voided', 'missing_support'];

function RowAction({ row, onOpen }: { row: ExpenseRow; onOpen: (id: string) => void }) {
  const { t } = useTranslation();

  if (row.kind === 'payroll') {
    const url = row.concept === 'advance' ? `${PageURLS.admin.payroll}?tab=adjustments` : PageURLS.admin.payroll;

    return (
      <Link to={url} viewTransition className='text-sm text-primary underline'>
        {t('payments:admin.expenses.viewInPayroll')}
      </Link>
    );
  }

  return (
    <Button color='primary' variant='outlined' size='small' type='button' onClick={() => onOpen(row.id)}>
      {t('payments:admin.view')}
    </Button>
  );
}

/** Expenses with what is owed and spent, and the money paid in Nómina. Needs `manage:finance`. */
export function ExpensesPanel() {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const dates = useInvoicingDates();
  const [q, setQ] = useState('');
  const [state, setState] = useState<string>(ALL);
  const [type, setType] = useState<string>(ALL);
  const [event, setEvent] = useState<string>(ALL);
  const [month, setMonth] = useState<string>(ALL);
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const query: ExpenseQuery = {
    q: q.trim() || undefined,
    state: state === ALL ? undefined : (state as ExpenseStateFilter),
    expense_type_id: type === ALL || type === PAYROLL ? undefined : type,
    only_payroll: type === PAYROLL || undefined,
    event_id: event === ALL ? undefined : event,
    month: month === ALL ? undefined : month,
  };
  const { response: optionsResponse, reFetch: reloadOptions } = usePromise(
    () => DansshipAPI.expensesAdmin.getOptions(),
    true,
    [],
  );
  const { response, isLoading, reFetch } = usePromise(
    () => DansshipAPI.expensesAdmin.list(query, page, PAGE_SIZE),
    true,
    [q, state, type, event, month, page],
  );
  const options = optionsResponse?.ok ? optionsResponse.data : undefined;
  const failed = Boolean((response && !response.ok) || (optionsResponse && !optionsResponse.ok));
  const data = response?.ok ? response.data : undefined;
  const items = data?.items ?? [];
  const summary = data?.summary;

  useLastPage(data, page, PAGE_SIZE, setPage);

  const handleSearch = useCallback((value: string) => {
    setQ(value);
    setPage(1);
  }, []);
  const filterBy = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };
  const monthLabel = (value: string) => {
    const parsed = parseMonthKey(value);

    return formatMonthLabel(parsed.year, parsed.month, locale);
  };
  const count = (value: number) => t('payments:admin.expenses.count', { count: value });

  const download = async () => {
    setIsDownloading(true);

    try {
      await DansshipAPI.expensesAdmin.download({ ...query, state: undefined });
    } catch {
      toast.error(t('payments:admin.expenses.downloadFailed'));
    } finally {
      setIsDownloading(false);
    }
  };

  const describe = (row: ExpenseRow) =>
    row.kind === 'expense'
      ? row.description
      : row.concept === 'advance' || !row.period_year || !row.period_month
        ? t('payments:admin.expenses.payroll.advance')
        : t('payments:admin.expenses.payroll.cuenta', {
            month: formatMonthLabel(row.period_year, row.period_month, locale).toLowerCase(),
          });
  const typeOf = (row: ExpenseRow) =>
    row.kind === 'expense'
      ? [row.expense_type_name, row.event_name].filter(Boolean).join(' · ')
      : t('payments:admin.expenses.payroll.type');
  const dayOf = (row: ExpenseRow) =>
    row.kind === 'expense' && row.due_on && (row.state === 'owed' || row.state === 'overdue')
      ? t('payments:admin.expenses.dueOn', { date: dates.day(row.due_on) })
      : dates.day(row.listed_on);

  const payee = (row: ExpenseRow) => (
    <div className='grid min-w-0 gap-0.5'>
      <span className='break-words'>{row.payee_name}</span>
      <span className='text-sm text-muted-foreground'>
        {row.kind === 'payroll'
          ? t('payments:admin.expenses.payroll.team')
          : (row.payee_document ?? t('payments:admin.expenses.payee.noDocument'))}
      </span>
    </div>
  );
  const concept = (row: ExpenseRow) => (
    <div className='grid min-w-0 gap-0.5'>
      <span className='break-words'>{describe(row)}</span>
      <span className='flex flex-wrap items-center gap-2 text-sm text-muted-foreground'>
        {typeOf(row)}
        {row.kind === 'expense' && row.missing_support ? (
          <Badge variant='outlineTertiary' size='small'>
            {t('payments:admin.income.missingSupport')}
          </Badge>
        ) : null}
        {row.kind === 'expense' && row.has_account_change ? (
          <Badge variant='outlineWarning' size='small'>
            {t('payments:admin.expenses.accountChange.tag')}
          </Badge>
        ) : null}
      </span>
    </div>
  );
  const money = (row: ExpenseRow) => (
    <div className='grid gap-0.5'>
      <span className='font-semibold'>{formatPrice(row.amount, 'COP')}</span>
      {row.kind === 'expense' && row.paid_amount > 0 && row.paid_amount < row.amount ? (
        <span className='text-sm text-muted-foreground'>
          {t('payments:admin.expenses.paidSoFar', {
            amount: formatPrice(row.paid_amount, 'COP'),
          })}
        </span>
      ) : null}
    </div>
  );
  const badge = (row: ExpenseRow) => <ExpenseStateBadge state={row.kind === 'expense' ? row.state : 'paid'} />;
  const all = { value: ALL, label: t('admin:invoicing.filters.all') };

  return (
    <div className='@container grid gap-4'>
      <div className='grid gap-3 @3xl:grid-cols-3'>
        <Tile
          label={t('payments:admin.expenses.summary.owed')}
          value={summary ? formatPrice(summary.owed, 'COP') : '—'}
          detail={
            summary
              ? [
                  count(summary.owed_count),
                  summary.overdue_count
                    ? t('payments:admin.expenses.overdueCount', {
                        count: summary.overdue_count,
                      })
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : undefined
          }
        />
        <Tile
          label={t('payments:admin.expenses.summary.toReimburse')}
          value={summary ? formatPrice(summary.to_reimburse, 'COP') : '—'}
          detail={summary ? count(summary.to_reimburse_count) : undefined}
        />
        <Tile
          label={
            month === ALL
              ? t('payments:admin.expenses.summary.spent')
              : t('payments:admin.expenses.summary.spentMonth', {
                  month: monthLabel(month),
                })
          }
          value={summary ? formatPrice(summary.spent, 'COP') : '—'}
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
      </div>

      <div className='flex justify-end'>
        <Button
          color='primary'
          variant='solid'
          type='button'
          disabled={!options}
          onClick={() => setIsRegistering(true)}
        >
          {t('payments:admin.expenses.register')}
        </Button>
      </div>

      <ListFilters
        searchId='expenses-search'
        searchLabel={t('payments:admin.expenses.payee.label')}
        searchPlaceholder={t('payments:admin.expenses.payee.placeholder')}
        search={q}
        onSearch={handleSearch}
        selects={[
          {
            name: 'state',
            label: t('payments:admin.expenses.filter.state'),
            value: state,
            options: [
              all,
              ...STATES.map(value => ({
                value,
                label:
                  value === 'missing_support'
                    ? t('payments:admin.income.missingSupport')
                    : t(`payments:admin.expenses.state.${value}`),
              })),
            ],
            onChange: filterBy(setState),
          },
          {
            name: 'type',
            label: t('payments:admin.expenses.form.type'),
            value: type,
            options: [
              all,
              ...(options?.types ?? []).map(item => ({
                value: item.id,
                label: item.name,
              })),
              {
                value: PAYROLL,
                label: t('payments:admin.expenses.payroll.type'),
              },
            ],
            onChange: filterBy(setType),
          },
          {
            name: 'event',
            label: t('payments:admin.expenses.filter.event'),
            value: event,
            options: [
              all,
              ...(options?.events ?? []).map(item => ({
                value: item.id,
                label: item.name,
              })),
            ],
            onChange: filterBy(setEvent),
          },
          {
            name: 'month',
            label: t('payments:admin.filter.month'),
            value: month,
            options: [
              all,
              ...buildMonthKeys().map(value => ({
                value,
                label: monthLabel(value),
              })),
            ],
            onChange: filterBy(setMonth),
          },
        ]}
      />

      {failed ? (
        <div role='alert' className='grid justify-items-center gap-3 py-6 text-center'>
          <p className='m-0 text-sm text-muted-foreground'>{t('payments:admin.expenses.loadFailed')}</p>
          <Button
            color='primary'
            variant='outlined'
            type='button'
            onClick={() => {
              void reFetch();
              void reloadOptions();
            }}
          >
            {t('admin:invoicing.retry')}
          </Button>
        </div>
      ) : isLoading && !data ? (
        <SpinnerLoader />
      ) : items.length === 0 ? (
        <SectionEmpty message={t('payments:admin.expenses.empty')} />
      ) : (
        <>
          <p className='m-0 text-sm text-muted-foreground'>{count(data?.total ?? 0)}</p>
          <div className='hidden overflow-hidden rounded-xl border border-border bg-background-paper @4xl:block'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('payments:admin.expenses.table.payee')}</TableHead>
                  <TableHead>{t('payments:admin.expenses.table.expense')}</TableHead>
                  <TableHead>{t('payments:admin.table.date')}</TableHead>
                  <TableHead>{t('payments:admin.expenses.form.amount')}</TableHead>
                  <TableHead>{t('payments:admin.expenses.filter.state')}</TableHead>
                  <TableHead>{t('admin:invoicing.table.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map(row => (
                  <TableRow key={row.id}>
                    <TableCell>{payee(row)}</TableCell>
                    <TableCell>{concept(row)}</TableCell>
                    <TableCell>{dayOf(row)}</TableCell>
                    <TableCell>{money(row)}</TableCell>
                    <TableCell>{badge(row)}</TableCell>
                    <TableCell>
                      <RowAction row={row} onOpen={setOpenId} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className='grid gap-3 @4xl:hidden'>
            {items.map(row => (
              <Card key={row.id} className='gap-3 border-border bg-background-paper p-4'>
                <div className='flex items-start justify-between gap-3'>
                  {payee(row)}
                  <div className='shrink-0 text-right'>{money(row)}</div>
                </div>
                <div className='flex items-end justify-between gap-3 text-sm'>
                  {concept(row)}
                  <span className='shrink-0 text-muted-foreground'>{dayOf(row)}</span>
                </div>
                <div>{badge(row)}</div>
                <RowAction row={row} onOpen={setOpenId} />
              </Card>
            ))}
          </div>

          <ListPagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />
        </>
      )}

      {options && isRegistering ? (
        <RegisterExpenseDialog
          options={options}
          onOptionsChanged={reloadOptions}
          onClose={() => setIsRegistering(false)}
          onSaved={() => {
            setIsRegistering(false);
            void reFetch();
          }}
        />
      ) : null}

      {options && openId ? (
        <ExpenseDetailDialog
          expenseId={openId}
          options={options}
          onClose={() => setOpenId(null)}
          onChanged={() => void reFetch()}
        />
      ) : null}
    </div>
  );
}
