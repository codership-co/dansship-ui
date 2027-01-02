import { format, subDays } from 'date-fns';
import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AccountDeletionCaseDialog, caseDeadline, matterTag } from './account-deletion-case-dialog';
import { ReportDateRange } from './report-date-range';

import { SpinnerLoader } from '@components/loaders';
import { Card, CardContent, CardHeader, CardTitle } from '@components/ui';
import { type AccountDeletionCase, DansshipAPI } from '@core/api';
import { cn, colombiaToday, formatCalendarDay, toColombiaDateKey } from '@helpers';
import { usePromise } from '@hooks';

const PAGE_SIZE = 20;
const FILTERS = [false, true] as const;

/**
 * «Cuentas eliminadas» tab of Reportes (ADR-096): how many accounts were deleted in the period and
 * the ones the team still has to finish by hand. Open cases are shown whatever the period.
 */
export function AccountDeletions() {
  const { t } = useTranslation();
  const initialRange = {
    start: format(subDays(colombiaToday(), 30), 'yyyy-MM-dd'),
    end: format(colombiaToday(), 'yyyy-MM-dd'),
  };
  const [dateRange, setDateRange] = useState(initialRange);
  const [applied, setApplied] = useState(initialRange);
  const [isResolved, setIsResolved] = useState(false);
  const [page, setPage] = useState(0);
  const [current, setCurrent] = useState<AccountDeletionCase | null>(null);
  const { response, error, isLoading, reFetch } = usePromise(
    () =>
      DansshipAPI.accountDeletionAdmin.getReport({
        is_resolved: isResolved,
        from_date: applied.start,
        to_date: applied.end,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      }),
    true,
    [isResolved, applied.start, applied.end, page],
  );
  const report = response?.ok ? response.data : null;
  const hasFailed = !isLoading && (Boolean(error) || response?.ok === false);
  const pages = Math.ceil((report?.total ?? 0) / PAGE_SIZE);

  const tiles = report
    ? [
        { key: 'deleted', value: report.deleted_in_period, isLate: false },
        { key: 'open', value: report.open_count, isLate: false },
        { key: 'overdue', value: report.overdue_count, isLate: report.overdue_count > 0 },
      ]
    : [];

  return (
    <div className='space-y-6' data-sentry-mask>
      <ReportDateRange
        dateRange={dateRange}
        appliedDateRange={applied}
        onDateRangeChange={setDateRange}
        onApply={() => {
          setApplied(dateRange);
          setPage(0);
        }}
      />

      <div className='grid gap-4 sm:grid-cols-3'>
        {tiles.map(({ key, value, isLate }) => (
          <Card key={key} className='gap-1.5 border-border bg-white px-5 py-4 text-foreground shadow-sm'>
            <span className='text-sm text-muted-foreground'>{t(`reports:accountDeletions.tiles.${key}`)}</span>
            <b className={cn('text-3xl leading-none', isLate && 'text-alert-700')}>{value}</b>
            <span className='text-sm text-muted-foreground'>
              {t(`reports:accountDeletions.tiles.${key}Hint`, { count: report?.resolution_business_days })}
            </span>
          </Card>
        ))}
      </div>

      <Card className='gap-0 border-border bg-white py-0 text-foreground shadow-sm'>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-gray-50/50 py-4'>
          <div className='min-w-0'>
            <CardTitle className='text-lg text-gray-800'>{t('reports:accountDeletions.title')}</CardTitle>
            <p className='m-0 mt-1 text-sm text-muted-foreground'>{t('reports:accountDeletions.subtitle')}</p>
          </div>
          <div role='group' aria-label={t('reports:accountDeletions.filter')} className='flex gap-1'>
            {FILTERS.map(value => (
              <Button
                key={String(value)}
                color='primary'
                size='small'
                className='min-h-11'
                variant={isResolved === value ? 'solid' : 'text'}
                aria-pressed={isResolved === value}
                onClick={() => {
                  setIsResolved(value);
                  setPage(0);
                }}
              >
                {t(`reports:accountDeletions.${value ? 'resolved' : 'open'}`)}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className='p-0'>
          {hasFailed ? (
            <div role='alert' className='grid justify-items-center gap-3 px-6 py-8 text-center text-sm'>
              {t('reports:accountDeletions.loadFailed')}
              <Button
                color='primary'
                size='small'
                variant='outlined'
                onClick={() => void reFetch().catch(() => undefined)}
              >
                {t('reports:accountDeletions.retry')}
              </Button>
            </div>
          ) : isLoading || !report ? (
            <SpinnerLoader />
          ) : report.items.length === 0 ? (
            <p className='m-0 px-6 py-8 text-center text-sm text-muted-foreground'>
              {t(isResolved ? 'reports:accountDeletions.emptyResolved' : 'reports:accountDeletions.empty')}
            </p>
          ) : (
            <ul className='m-0 list-none divide-y divide-border p-0'>
              {report.items.map(item => (
                <li
                  key={item.id}
                  className='grid gap-2.5 px-6 py-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1.6fr)_minmax(0,1fr)_auto] lg:items-center lg:gap-5'
                >
                  <div className='min-w-0'>
                    <p className='m-0 font-semibold wrap-anywhere'>{item.full_name}</p>
                    <p className='m-0 text-sm text-muted-foreground wrap-anywhere'>
                      {[item.email, item.phone].filter(Boolean).join(' · ') || t('reports:accountDeletions.noContact')}
                    </p>
                  </div>
                  <div className='flex flex-wrap gap-1.5'>
                    {item.matters.length ? (
                      item.matters.map(matter => (
                        <span
                          key={matter.code}
                          className='rounded-full bg-secondary-200 px-2.5 py-1 text-[13px] font-medium text-primary-900'
                        >
                          {matterTag(matter, t)}
                        </span>
                      ))
                    ) : (
                      <span className='text-sm text-muted-foreground'>{t('reports:accountDeletions.nothingLeft')}</span>
                    )}
                  </div>
                  <div className='text-sm text-muted-foreground'>
                    <p className='m-0'>
                      {t('reports:accountDeletions.asked', {
                        day: formatCalendarDay(toColombiaDateKey(item.requested_at), 'es'),
                      })}
                    </p>
                    <p className={cn('m-0', item.is_overdue && 'font-semibold text-alert-700')}>
                      {caseDeadline(item, t)}
                    </p>
                  </div>
                  <Button
                    color='primary'
                    size='small'
                    variant='outlined'
                    className='min-h-11 justify-self-start'
                    aria-label={t(`reports:accountDeletions.${isResolved ? 'seeCase' : 'solveCase'}`, {
                      name: item.full_name,
                    })}
                    onClick={() => setCurrent(item)}
                  >
                    {t(`reports:accountDeletions.${isResolved ? 'see' : 'solve'}`)}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {pages > 1 ? (
            <div className='flex items-center justify-between gap-3 border-t border-border px-6 py-3 text-sm'>
              <Button
                color='primary'
                size='small'
                variant='text'
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                {t('reports:accountDeletions.previous')}
              </Button>
              {t('reports:accountDeletions.page', { page: page + 1, pages })}
              <Button
                color='primary'
                size='small'
                variant='text'
                disabled={page + 1 >= pages}
                onClick={() => setPage(page + 1)}
              >
                {t('reports:accountDeletions.next')}
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {current ? (
        <AccountDeletionCaseDialog
          item={current}
          onClose={() => setCurrent(null)}
          onResolved={() => {
            setCurrent(null);
            setPage(0);
            void reFetch().catch(() => undefined);
          }}
        />
      ) : null}
    </div>
  );
}
