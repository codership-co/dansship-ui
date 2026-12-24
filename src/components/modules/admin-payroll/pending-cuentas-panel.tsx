import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Tile } from './payroll-summary';
import { DEFAULT_PENDING_FILTERS, PendingCuentasFilters, filterPendingCuentas } from './pending-cuentas-filters';
import { PendingCuentasCards, PendingCuentasTable } from './pending-cuentas-table';

import { SectionEmpty } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { DansshipAPI } from '@core/api';
import { formatPrice } from '@helpers';
import { usePromise } from '@hooks';

/** Who should have generated a cuenta de cobro and has not, to write to them. Read only. */
export function PendingCuentasPanel() {
  const { t } = useTranslation();
  const [filters, setFilters] = useState(DEFAULT_PENDING_FILTERS);
  const { response, isLoading, reFetch } = usePromise(
    () => DansshipAPI.instructorPaymentsAdmin.listPendingCuentas(),
    true,
    [],
  );

  const failed = response !== null && response !== undefined && !response.ok;
  const items = response?.ok ? response.data?.items : undefined;
  const visible = filterPendingCuentas(items ?? [], filters);
  const people = new Set(visible.map(item => item.user_id)).size;
  const amount = visible.reduce((total, item) => total + (item.estimated_amount ?? 0), 0);

  return (
    <div className='@container grid gap-4'>
      <p className='m-0 max-w-2xl text-sm text-muted-foreground'>{t('admin:payroll.pending.subtitle')}</p>

      {failed ? (
        <div role='alert' className='grid justify-items-center gap-3 py-6 text-center'>
          <p className='m-0 text-sm text-muted-foreground'>{t('admin:payroll.pending.loadFailed')}</p>
          <Button color='primary' variant='outlined' type='button' disabled={isLoading} onClick={() => void reFetch()}>
            {t('admin:payroll.pending.retry')}
          </Button>
        </div>
      ) : !items ? (
        <SpinnerLoader />
      ) : items.length === 0 ? (
        <SectionEmpty message={t('admin:payroll.pending.emptyTitle')} label={t('admin:payroll.pending.empty')} />
      ) : (
        <>
          <PendingCuentasFilters items={items} values={filters} onChange={setFilters} />
          <div className='grid grid-cols-2 gap-3'>
            <Tile
              label={t('admin:payroll.pending.summary.count')}
              value={String(visible.length)}
              detail={t('admin:payroll.pending.summary.people', {
                count: people,
              })}
            />
            <Tile
              label={t('admin:payroll.pending.summary.amount')}
              value={formatPrice(amount, 'COP')}
              detail={t('admin:payroll.pending.summary.amountDetail')}
            />
          </div>
          {visible.length === 0 ? (
            <SectionEmpty message={t('admin:payroll.pending.emptyFiltered')} />
          ) : (
            <>
              <PendingCuentasTable items={visible} />
              <PendingCuentasCards items={visible} />
            </>
          )}
        </>
      )}
    </div>
  );
}
