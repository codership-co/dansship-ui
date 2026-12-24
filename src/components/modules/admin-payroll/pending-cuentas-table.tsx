import type { ComponentProps } from 'react';

import { format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { LuMessageCircle } from 'react-icons/lu';
import { Link } from 'react-router';

import { formatMonthLabel } from './adjustment-months';
import { usePendingCuentaCopy } from './use-pending-cuenta-copy';

import { Badge, Card, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { PageURLS } from '@core/constants';
import { documentCut, formatPrice } from '@helpers';
import { useDateLocale } from '@hooks';

import type { PendingCuenta, PendingCuentaReason } from '@core/api';

const REASON_VARIANT: Record<PendingCuentaReason, NonNullable<ComponentProps<typeof Badge>['variant']>> = {
  not_generated: 'outlineWarning',
  missing_documents: 'destructive',
  waiting_previous_cut: 'outlineNeutral',
  review_assignment: 'destructive',
};

const rowKey = (item: PendingCuenta) => [item.user_id, item.period_year, item.period_month, item.cut_number].join('-');

function PersonCell({ item }: { item: PendingCuenta }) {
  const { t } = useTranslation();

  return (
    <div className='grid min-w-0 gap-0.5'>
      <span className='font-medium'>{item.full_name}</span>
      {item.email ? (
        <Link
          className='truncate text-sm underline underline-offset-2 hover:text-primary'
          to={`${PageURLS.admin.userDetails(item.user_id)}?tab=payment-documents`}
        >
          {item.email}
        </Link>
      ) : null}
      <span className='text-xs text-muted-foreground'>
        {t(`admin:payroll.paymentTypes.${item.payment_type}`, {
          defaultValue: item.payment_type,
        })}
      </span>
    </div>
  );
}

function PeriodCell({ item }: { item: PendingCuenta }) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const cut = documentCut(item);

  return (
    <div className='grid gap-0.5'>
      <span>{formatMonthLabel(item.period_year, item.period_month, locale)}</span>
      {cut ? <span className='text-[13px]'>{t('admin:payroll.cuts.label', { ...cut })}</span> : null}
      <span className='text-xs text-muted-foreground'>
        {t('admin:payroll.pending.openedOn', {
          date: format(parseISO(item.available_from), 'd MMM yyyy', { locale }),
        })}
      </span>
    </div>
  );
}

function ReasonCell({ item }: { item: PendingCuenta }) {
  const { t } = useTranslation();
  const copy = usePendingCuentaCopy();

  return (
    <div className='grid justify-items-start gap-1'>
      <Badge size='small' variant={REASON_VARIANT[item.reason]}>
        {t(`admin:payroll.pending.reasons.${item.reason}`)}
      </Badge>
      {/* «Ya puede generarla» is not true for a deactivated user. */}
      {item.user_is_active || item.reason !== 'not_generated' ? (
        <span className='text-[13px] whitespace-normal text-muted-foreground'>{copy.detail(item)}</span>
      ) : null}
      {item.user_is_active ? null : (
        <>
          <Badge size='small' variant='outlineNeutral'>
            {t('admin:payroll.pending.inactive.label')}
          </Badge>
          <span className='text-[13px] whitespace-normal text-muted-foreground'>
            {t('admin:payroll.pending.inactive.detail')}
          </span>
        </>
      )}
    </div>
  );
}

function ContactCell({ item, size }: { item: PendingCuenta; size: 'small' | 'regular' }) {
  const { t } = useTranslation();
  const copy = usePendingCuentaCopy();

  // The team fixes the assignment: there is nothing to ask the person.
  if (item.reason === 'review_assignment') return <>—</>;

  const link = copy.whatsAppLink(item);

  if (!link) {
    return <span className='text-[13px] text-muted-foreground'>{t('admin:payroll.pending.whatsapp.noPhone')}</span>;
  }

  return (
    <Button
      color='primary'
      variant='outlined'
      size={size}
      type='button'
      aria-label={t('admin:payroll.pending.whatsapp.label', {
        name: item.full_name,
      })}
      onClick={() => window.open(link, '_blank', 'noopener,noreferrer')}
    >
      <LuMessageCircle className='size-4' />
      {t('admin:payroll.pending.whatsapp.button')}
    </Button>
  );
}

const amountLabel = (item: PendingCuenta) =>
  item.estimated_amount === null ? '—' : formatPrice(item.estimated_amount, 'COP');

export function PendingCuentasTable({ items }: { items: Array<PendingCuenta> }) {
  const { t } = useTranslation();

  return (
    <div className='hidden overflow-hidden rounded-xl border border-border bg-background-paper @3xl:block'>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('admin:payroll.pending.table.person')}</TableHead>
            <TableHead>{t('admin:payroll.pending.table.period')}</TableHead>
            <TableHead>{t('admin:payroll.pending.table.amount')}</TableHead>
            <TableHead>{t('admin:payroll.pending.table.reason')}</TableHead>
            <TableHead>{t('admin:payroll.pending.table.contact')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map(item => (
            <TableRow key={rowKey(item)}>
              <TableCell>
                <PersonCell item={item} />
              </TableCell>
              <TableCell>
                <PeriodCell item={item} />
              </TableCell>
              <TableCell>{amountLabel(item)}</TableCell>
              <TableCell>
                <ReasonCell item={item} />
              </TableCell>
              <TableCell>
                <ContactCell item={item} size='small' />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function PendingCuentasCards({ items }: { items: Array<PendingCuenta> }) {
  const { t } = useTranslation();

  return (
    <div className='grid gap-3 @3xl:hidden'>
      {items.map(item => (
        <Card key={rowKey(item)} className='gap-3 border-border bg-background-paper p-4'>
          <PersonCell item={item} />
          <ReasonCell item={item} />
          <div className='grid grid-cols-2 gap-2 text-sm'>
            <div className='grid content-start gap-0.5'>
              <span className='text-muted-foreground'>{t('admin:payroll.pending.table.period')}</span>
              <PeriodCell item={item} />
            </div>
            <div className='grid content-start gap-0.5'>
              <span className='text-muted-foreground'>{t('admin:payroll.pending.table.amount')}</span>
              <span>{amountLabel(item)}</span>
            </div>
          </div>
          {item.reason === 'review_assignment' ? null : <ContactCell item={item} size='regular' />}
        </Card>
      ))}
    </div>
  );
}
