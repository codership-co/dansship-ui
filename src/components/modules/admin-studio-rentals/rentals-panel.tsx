import { Button } from 'polpo/components';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { datesSummary, spaceTitle } from '../studio-rental/rental-view';

import { RentalCancelDialog, RentalCashDialog, RentalDetailDialog } from './rental-detail-dialog';
import { RentalEditDialog } from './rental-edit-dialog';
import { Field, OptionSelect } from './rental-form';
import { RENTAL_STAGES, RentalStageBadge } from './rental-stage-badge';
import { TABLE_BOX, TABLE_CELL, TABLE_HEAD, TABLE_HEAD_CELL, TABLE_ROW } from './responsive-table';

import { SpinnerLoader } from '@components/loaders';
import { ListPagination } from '@components/navigation';
import { type AdminRental, DansshipAPI, type RentalStage } from '@core/api';
import { cn, formatPrice } from '@helpers';
import { useDateLocale, usePagedList, usePromise } from '@hooks';

const ALL = 'all';
type Mode = 'detail' | 'edit' | 'cash' | 'cancel';

/** «Rentas»: every rental with its person and what it waits for. */
export function RentalsPanel() {
  const { t, i18n } = useTranslation();
  const locale = useDateLocale();
  const [stage, setStage] = useState<RentalStage | typeof ALL>(ALL);
  const [open, setOpen] = useState<{ rental: AdminRental; mode: Mode } | null>(null);
  const { items, total, page, pageSize, setPage, isLoading, hasError, reload } = usePagedList<AdminRental>(
    async ({ limit, offset }) => {
      const { ok, data } = await DansshipAPI.studioRentalAdmin.getRentals({
        stage: stage === ALL ? undefined : stage,
        page: offset / limit + 1,
        page_size: limit,
      });

      return { ok, data: data ? { items: data.items, total: data.total, limit, offset } : null };
    },
    undefined,
    [stage],
  );
  // Settling the only rental of the last page leaves it empty: go back to the last one with rentals.
  useEffect(() => {
    if (!isLoading && !items.length && total > 0) setPage(Math.ceil(total / pageSize));
  }, [isLoading, items.length, total, pageSize, setPage]);

  const { response: overdue, reFetch: reloadOverdue } = usePromise(() =>
    DansshipAPI.studioRentalAdmin.getRentals({ stage: 'balance_overdue', page: 1, page_size: 1 }),
  );
  const overdueCount = overdue?.data?.total ?? 0;

  const showStage = (next: RentalStage | typeof ALL) => {
    setStage(next);
    setPage(1);
  };

  const refresh = () => {
    void reload();
    void reloadOverdue();
  };

  const close = () => setOpen(null);
  const done = (message: string) => () => {
    toast.success(t(`studioRental:admin.toast.${message}`));
    close();
    refresh();
  };

  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-4'>
      <div className='flex flex-wrap items-end justify-between gap-3'>
        <div className='w-full sm:w-64'>
          <Field label={t('studioRental:admin.rentals.stage')}>
            {id => (
              <OptionSelect
                id={id}
                value={stage}
                options={[
                  { value: ALL, label: t('studioRental:admin.rentals.all') },
                  ...RENTAL_STAGES.map(value => ({ value, label: t(`studioRental:admin.stages.${value}`) })),
                ]}
                onChange={value => showStage(value as RentalStage | typeof ALL)}
              />
            )}
          </Field>
        </div>
        {isLoading || hasError ? null : (
          <p className='m-0 text-sm text-muted-foreground' aria-live='polite'>
            {t('studioRental:admin.rentals.count', { count: total })}
          </p>
        )}
      </div>

      {overdueCount > 0 && stage !== 'balance_overdue' ? (
        <div className='flex flex-wrap items-center justify-between gap-3 rounded-xl bg-warning-100 px-4 py-3.5 text-sm font-medium text-warning-800'>
          <span>
            {t('studioRental:admin.rentals.overdue', {
              count: overdueCount,
              name: overdue?.data?.items[0]?.person.full_name,
            })}
          </span>
          <Button
            type='button'
            color='primary'
            variant='outlined'
            size='small'
            className='min-h-11 bg-white'
            onClick={() => showStage('balance_overdue')}
          >
            {t('studioRental:admin.rentals.seeOverdue')}
          </Button>
        </div>
      ) : null}

      {isLoading && !items.length ? (
        <div className='flex justify-center py-8'>
          <SpinnerLoader />
        </div>
      ) : hasError ? (
        <p className={cn(TABLE_BOX, 'm-0 px-6 py-10 text-center text-sm')}>{t('studioRental:admin.loadError')}</p>
      ) : !items.length ? (
        <p className={cn(TABLE_BOX, 'm-0 px-6 py-10 text-center text-sm')}>
          {t(`studioRental:admin.rentals.${stage === ALL ? 'empty' : 'emptyStage'}`)}
        </p>
      ) : (
        <div className={cn(TABLE_BOX, isLoading && 'opacity-60')} data-sentry-mask>
          <table className='block w-full border-collapse text-sm md:table'>
            <thead className={TABLE_HEAD}>
              <tr>
                <th className={TABLE_HEAD_CELL}>{t('studioRental:admin.rentals.columns.space')}</th>
                <th className={TABLE_HEAD_CELL}>{t('studioRental:admin.rentals.columns.person')}</th>
                <th className={TABLE_HEAD_CELL}>{t('studioRental:admin.rentals.columns.stage')}</th>
                <th className={TABLE_HEAD_CELL}>{t('studioRental:admin.rentals.columns.total')}</th>
                <th className={TABLE_HEAD_CELL}>
                  <span className='sr-only'>{t('studioRental:admin.rentals.columns.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className='block md:table-row-group'>
              {items.map(rental => {
                const space = spaceTitle(rental.space, t, i18n.language);
                const when = datesSummary(rental.dates, t, locale);

                return (
                  <tr key={rental.id} className={TABLE_ROW}>
                    <td className={TABLE_CELL}>
                      <strong className='block font-semibold'>{space}</strong>
                      {when}
                    </td>
                    <td className={TABLE_CELL}>{rental.person.full_name}</td>
                    <td className={TABLE_CELL}>
                      <RentalStageBadge stage={rental.stage} />
                    </td>
                    <td className={cn(TABLE_CELL, 'whitespace-nowrap')}>
                      {formatPrice(Number(rental.total_price), rental.currency)}
                    </td>
                    <td className={cn(TABLE_CELL, 'md:text-right')}>
                      <Button
                        type='button'
                        color='primary'
                        variant='outlined'
                        size='small'
                        className='mt-1 min-h-11 md:mt-0'
                        aria-label={t('studioRental:admin.rentals.openNamed', { space, when })}
                        onClick={() => setOpen({ rental, mode: 'detail' })}
                      >
                        {t('studioRental:admin.rentals.open')}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ListPagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      {open?.mode === 'detail' ? (
        <RentalDetailDialog
          rental={open.rental}
          onClose={close}
          onEdit={() => setOpen({ ...open, mode: 'edit' })}
          onCash={() => setOpen({ ...open, mode: 'cash' })}
          onCancel={() => setOpen({ ...open, mode: 'cancel' })}
        />
      ) : null}
      {open?.mode === 'edit' ? (
        <RentalEditDialog rental={open.rental} onClose={close} onSaved={done('rentalSaved')} onOutdated={refresh} />
      ) : null}
      {open?.mode === 'cash' ? (
        <RentalCashDialog rental={open.rental} onClose={close} onDone={done('cashSaved')} onOutdated={refresh} />
      ) : null}
      {open?.mode === 'cancel' ? (
        <RentalCancelDialog
          rental={open.rental}
          onClose={close}
          onDone={done('rentalCancelled')}
          onOutdated={refresh}
        />
      ) : null}
    </div>
  );
}
