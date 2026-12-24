import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronDown } from 'react-icons/lu';

import { formatMonthLabel, parseMonthKey, toMonthKey } from './adjustment-months';

import { Card, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@components/ui';
import { useDateLocale } from '@hooks';

import type { PendingCuenta, PendingCuentaReason } from '@core/api';

export interface PendingFilterValues {
  q: string;
  /** YYYY-MM or 'all' */
  month: string;
  reason: 'all' | PendingCuentaReason;
}

const REASONS: Array<PendingCuentaReason> = [
  'not_generated',
  'missing_documents',
  'waiting_previous_cut',
  'review_assignment',
];

export const DEFAULT_PENDING_FILTERS: PendingFilterValues = {
  q: '',
  month: 'all',
  reason: 'all',
};

const monthKeyOf = (item: PendingCuenta) => toMonthKey(item.period_year, item.period_month);

export function filterPendingCuentas(items: Array<PendingCuenta>, { q, month, reason }: PendingFilterValues) {
  const term = q.trim().toLowerCase();

  return items.filter(
    item =>
      (month === 'all' || monthKeyOf(item) === month) &&
      (reason === 'all' || item.reason === reason) &&
      (!term || [item.full_name, item.email ?? ''].some(value => value.toLowerCase().includes(term))),
  );
}

interface PendingCuentasFiltersProps {
  items: Array<PendingCuenta>;
  values: PendingFilterValues;
  onChange: (values: PendingFilterValues) => void;
}

export function PendingCuentasFilters({ items, values, onChange }: PendingCuentasFiltersProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const [isOpen, setIsOpen] = useState(false);
  const months = [...new Set(items.map(monthKeyOf))].sort().reverse();
  const hasChanges = Boolean(values.q.trim()) || values.month !== 'all' || values.reason !== 'all';
  const monthLabel = (key: string) => {
    const { year, month } = parseMonthKey(key);

    return formatMonthLabel(year, month, locale);
  };
  const summary = [
    values.month === 'all' ? t('admin:payroll.pending.filters.allMonths') : monthLabel(values.month),
    values.reason === 'all'
      ? t('admin:payroll.pending.filters.allReasons')
      : t(`admin:payroll.pending.reasons.${values.reason}`),
    ...(values.q.trim() ? [`“${values.q.trim()}”`] : []),
  ].join(' · ');

  return (
    <Card className='gap-4 border-border bg-background-paper p-4'>
      <button
        type='button'
        className='flex min-w-0 items-center gap-3 text-left'
        aria-expanded={isOpen}
        aria-label={t('admin:payroll.pending.filters.toggle')}
        onClick={() => setIsOpen(open => !open)}
      >
        <LuChevronDown className={`size-5 shrink-0 text-primary transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        <span className='grid min-w-0'>
          <span className='font-semibold'>{t('admin:payroll.pending.filters.title')}</span>
          <span className='truncate text-sm text-muted-foreground'>{summary}</span>
        </span>
      </button>

      {isOpen ? (
        <div className='grid gap-4'>
          <div className='grid gap-3 @3xl:grid-cols-3'>
            <div className='grid gap-1.5'>
              <Label htmlFor='pending-person'>{t('admin:payroll.pending.filters.person')}</Label>
              <Input
                id='pending-person'
                value={values.q}
                placeholder={t('admin:payroll.pending.filters.personPlaceholder')}
                onChange={event => onChange({ ...values, q: event.target.value })}
              />
            </div>

            <div className='grid gap-1.5'>
              <Label htmlFor='pending-month'>{t('admin:payroll.pending.filters.month')}</Label>
              <Select value={values.month} onValueChange={month => onChange({ ...values, month })}>
                <SelectTrigger id='pending-month'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>{t('admin:payroll.pending.filters.allMonths')}</SelectItem>
                  {months.map(key => (
                    <SelectItem key={key} value={key}>
                      {monthLabel(key)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className='grid gap-1.5'>
              <Label htmlFor='pending-reason'>{t('admin:payroll.pending.filters.reason')}</Label>
              <Select
                value={values.reason}
                onValueChange={reason =>
                  onChange({
                    ...values,
                    reason: reason as PendingFilterValues['reason'],
                  })
                }
              >
                <SelectTrigger id='pending-reason'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>{t('admin:payroll.pending.filters.allReasons')}</SelectItem>
                  {REASONS.map(reason => (
                    <SelectItem key={reason} value={reason}>
                      {t(`admin:payroll.pending.reasons.${reason}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {hasChanges ? (
            <div>
              <Button color='primary' variant='text' type='button' onClick={() => onChange(DEFAULT_PENDING_FILTERS)}>
                {t('admin:payroll.pending.filters.reset')}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
