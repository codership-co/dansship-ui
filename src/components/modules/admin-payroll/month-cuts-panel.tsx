import { format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { formatLongDay, formatMonthLabel } from './adjustment-months';
import { MonthCutsDialog } from './month-cuts-dialog';
import { nextMonthStart } from './month-cuts-draft';

import { SectionEmpty } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { ConfirmDialog } from '@components/modals';
import { Badge, Card, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { DANSSHIP_ERROR_CODE, DansshipAPI, DansshipAPIError, type MonthCuts } from '@core/api';
import { toColombiaDateKey } from '@helpers';
import { useDateLocale, usePromise } from '@hooks';

/** Split a month in cuts, so its cuentas de cobro open before the month ends. */
export function MonthCutsPanel() {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const [dialog, setDialog] = useState<{ editing: MonthCuts | null } | null>(null);
  const [toRemove, setToRemove] = useState<MonthCuts | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const { response, isLoading, reFetch } = usePromise(
    () => DansshipAPI.instructorPaymentsAdmin.listMonthCuts(),
    true,
    [],
  );

  const failed = response !== null && response !== undefined && !response.ok;
  const data = response?.ok ? response.data : undefined;
  const months = data?.months ?? [];
  const monthLabel = (item: MonthCuts) => formatMonthLabel(item.year, item.month, locale);

  const handleSaved = () => {
    setDialog(null);
    void reFetch();
  };

  const handleRemove = async () => {
    if (!toRemove) return;

    setIsRemoving(true);

    try {
      const result = await DansshipAPI.instructorPaymentsAdmin.removeMonthCuts(toRemove.year, toRemove.month);
      const inUse =
        result.error instanceof DansshipAPIError &&
        result.error.body.error_code === DANSSHIP_ERROR_CODE.PAYMENT_MONTH_CUTS_IN_USE;

      if (result.ok) {
        toast.success(t('admin:payroll.cuts.removeConfirm.success', { month: monthLabel(toRemove) }));
      } else {
        toast.error(t(inUse ? 'admin:payroll.cuts.inUse' : 'admin:payroll.cuts.removeConfirm.failed'));
      }

      if (result.ok || inUse) {
        setToRemove(null);
        void reFetch();
      }
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <div className='@container grid gap-4'>
      <div className='flex flex-col gap-3 @3xl:flex-row @3xl:items-center @3xl:justify-between'>
        <p className='m-0 max-w-2xl text-sm text-muted-foreground'>{t('admin:payroll.cuts.subtitle')}</p>
        <Button
          color='primary'
          variant='solid'
          type='button'
          className='w-full @3xl:w-auto'
          disabled={!data}
          onClick={() => setDialog({ editing: null })}
        >
          {t('admin:payroll.cuts.configure')}
        </Button>
      </div>

      {failed ? (
        <div role='alert' className='grid justify-items-center gap-3 py-6 text-center'>
          <p className='m-0 text-sm text-muted-foreground'>{t('admin:payroll.cuts.loadFailed')}</p>
          <Button color='primary' variant='outlined' type='button' onClick={() => void reFetch()}>
            {t('admin:payroll.cuts.retry')}
          </Button>
        </div>
      ) : isLoading && !data ? (
        <SpinnerLoader />
      ) : months.length === 0 ? (
        <SectionEmpty message={t('admin:payroll.cuts.emptyTitle')} label={t('admin:payroll.cuts.empty')} />
      ) : (
        months.map(item => (
          <MonthCard
            key={`${item.year}-${item.month}`}
            item={item}
            label={monthLabel(item)}
            onEdit={() => setDialog({ editing: item })}
            onRemove={() => setToRemove(item)}
          />
        ))
      )}

      {dialog ? (
        <MonthCutsDialog
          editing={dialog.editing}
          configuredMonths={months}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      ) : null}

      <ConfirmDialog
        open={toRemove !== null}
        onOpenChange={open => (open ? undefined : setToRemove(null))}
        onConfirm={handleRemove}
        title={t('admin:payroll.cuts.remove')}
        description={
          toRemove
            ? t('admin:payroll.cuts.removeConfirm.description', {
                month: monthLabel(toRemove),
                date: formatLongDay(nextMonthStart(toRemove.year, toRemove.month), locale),
              })
            : undefined
        }
        confirmLabel={t('admin:payroll.cuts.remove')}
        cancelLabel={t('admin:payroll.cuts.dialog.cancel')}
        confirmVariant='destructive'
        isLoading={isRemoving}
      />
    </div>
  );
}

function MonthCard({
  item,
  label,
  onEdit,
  onRemove,
}: {
  item: MonthCuts;
  label: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const today = toColombiaDateKey(new Date());

  return (
    <Card className='gap-4 border-border bg-background-paper p-4'>
      <div className='flex flex-col gap-3 @3xl:flex-row @3xl:items-center @3xl:justify-between'>
        <div className='grid gap-0.5'>
          <h3 className='m-0 text-base font-semibold'>{label}</h3>
          <span className='text-[13px] text-muted-foreground'>
            {t(item.has_documents ? 'admin:payroll.cuts.hasDocuments' : 'admin:payroll.cuts.noDocuments')}
          </span>
        </div>
        <div className='flex flex-wrap gap-2'>
          <Button color='primary' variant='outlined' type='button' onClick={onEdit}>
            {t('admin:payroll.cuts.edit')}
          </Button>
          {item.has_documents ? null : (
            <Button color='alert' variant='outlined' type='button' onClick={onRemove}>
              {t('admin:payroll.cuts.remove')}
            </Button>
          )}
        </div>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('admin:payroll.cuts.table.cut')}</TableHead>
            <TableHead>{t('admin:payroll.cuts.table.days')}</TableHead>
            <TableHead>{t('admin:payroll.cuts.table.opens')}</TableHead>
            <TableHead>{t('admin:payroll.cuts.table.status')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {item.cuts.map(cut => {
            const isOpen = cut.available_from <= today;

            return (
              <TableRow key={cut.number}>
                <TableCell className='font-medium'>{t('admin:payroll.cuts.name', { number: cut.number })}</TableCell>
                <TableCell>
                  {t('admin:payroll.cuts.days', {
                    startDay: Number(cut.start_date.slice(8, 10)),
                    endDay: Number(cut.end_date.slice(8, 10)),
                  })}
                </TableCell>
                <TableCell>{format(parseISO(cut.available_from), 'd MMM yyyy', { locale })}</TableCell>
                <TableCell>
                  <Badge size='small' variant={isOpen ? 'outlineActive' : 'outlineNeutral'}>
                    {t(isOpen ? 'admin:payroll.cuts.open' : 'admin:payroll.cuts.upcoming')}
                  </Badge>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
