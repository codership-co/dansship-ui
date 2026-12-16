import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';

import {
  BIRTHDAY_MONTHS,
  BIRTHDAY_TAG_VARIANT,
  birthdayContactLines,
  birthdayDayLabel,
  birthdayMonthLabel,
  birthdayPeriodLabel,
  defaultBirthdayFilters,
} from './birthday-report.helpers';

import { SpinnerLoader } from '@components/loaders';
import {
  Badge,
  BirthdayCake,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@components/ui';
import { BirthdayGroup, BirthdayPeriod, BirthdayReportItem, DansshipAPI } from '@core/api';
import { PageURLS } from '@core/constants';
import { cn } from '@helpers';
import { useDateLocale, usePromise } from '@hooks';

const PERIODS: Array<BirthdayPeriod> = ['week', 'next_week', 'month'];
const GROUPS: Array<BirthdayGroup> = ['community', 'instructors', 'all'];

/**
 * «Cumpleaños» tab of Reportes (ADR-075): who celebrates in a period, by group, with a CSV of
 * the same view. Only day and month are shown.
 */
export function BirthdayReport() {
  const { t } = useTranslation();
  const dateLocale = useDateLocale();
  const [filters, setFilters] = useState(() => defaultBirthdayFilters());
  const [isExporting, setIsExporting] = useState(false);

  const { response, isLoading } = usePromise(() => DansshipAPI.reportsAdmin.getBirthdays(filters), true, [
    filters.period,
    filters.group,
    filters.month,
  ]);
  const report = response?.ok ? response.data : null;
  const items = report?.items ?? [];

  async function exportCsv() {
    setIsExporting(true);
    try {
      await DansshipAPI.reportsAdmin.exportBirthdaysCsv(filters);
    } catch {
      toast.error(t('reports:birthdays.exportCsvFailed'));
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className='space-y-6'>
      <Card className='border-input shadow-sm'>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-gray-50/50 pb-4'>
          <div className='min-w-0'>
            <CardTitle className='text-lg text-gray-800'>{t('reports:birthdays.title')}</CardTitle>
            {report ? (
              <p className='mt-1 text-sm text-muted-foreground'>
                {birthdayPeriodLabel(report.period_start, report.period_end, dateLocale)} ·{' '}
                {t('reports:birthdays.count', { count: items.length })}
              </p>
            ) : null}
          </div>
          <Button
            color='primary'
            size='small'
            variant='flat'
            className='whitespace-nowrap'
            disabled={isExporting}
            onClick={() => void exportCsv()}
          >
            {t('reports:birthdays.exportCsv')}
          </Button>
        </CardHeader>
        <CardContent className='space-y-4 p-4'>
          <div className='flex flex-col gap-3 md:flex-row md:items-end'>
            <div className='grid w-full max-w-64 gap-1'>
              <Label htmlFor='birthday-period'>{t('reports:birthdays.period')}</Label>
              <Select
                value={filters.period}
                onValueChange={value => setFilters(current => ({ ...current, period: value as BirthdayPeriod }))}
              >
                <SelectTrigger id='birthday-period' className='bg-white'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERIODS.map(period => (
                    <SelectItem key={period} value={period}>
                      {t(`reports:birthdays.periods.${period}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {filters.period === 'month' ? (
              <div className='grid w-full max-w-64 gap-1'>
                <Label htmlFor='birthday-month'>{t('reports:birthdays.month')}</Label>
                <Select
                  value={String(filters.month)}
                  onValueChange={value => setFilters(current => ({ ...current, month: Number(value) }))}
                >
                  <SelectTrigger id='birthday-month' className='bg-white'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BIRTHDAY_MONTHS.map(month => (
                      <SelectItem key={month} value={String(month)}>
                        {birthdayMonthLabel(month, dateLocale)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <div className='grid w-full max-w-64 gap-1'>
              <Label htmlFor='birthday-group'>{t('reports:birthdays.group')}</Label>
              <Select
                value={filters.group}
                onValueChange={value => setFilters(current => ({ ...current, group: value as BirthdayGroup }))}
              >
                <SelectTrigger id='birthday-group' className='bg-white'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GROUPS.map(group => (
                    <SelectItem key={group} value={group}>
                      {t(`reports:birthdays.groups.${group}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className='text-sm text-muted-foreground'>{t(`reports:birthdays.groupHints.${filters.group}`)}</p>

          {isLoading ? (
            <div className='flex justify-center p-12'>
              <SpinnerLoader />
            </div>
          ) : response && !response.ok ? (
            <p className='py-4 text-center text-sm text-gray-500'>{t('reports:birthdays.loadFailed')}</p>
          ) : (
            <div className='overflow-x-auto rounded-md border'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('reports:birthdays.columns.day')}</TableHead>
                    <TableHead>{t('reports:birthdays.columns.name')}</TableHead>
                    <TableHead>{t('reports:birthdays.columns.type')}</TableHead>
                    <TableHead>{t('reports:birthdays.columns.contact')}</TableHead>
                    <TableHead className='text-right'>
                      <span className='sr-only'>{t('reports:birthdays.columns.actions')}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className='py-4 text-center text-gray-500'>
                        {t('reports:birthdays.empty')}
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map(item => <BirthdayRow key={item.user_id} item={item} />)
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className='rounded-lg border border-gray-200 bg-white p-4'>
        <span className='font-semibold text-gray-900'>{t('reports:birthdays.weeklyEmailTitle')}</span>
        <p className='mt-1 text-sm text-gray-500'>{t('reports:birthdays.weeklyEmailDescription')}</p>
      </div>
    </div>
  );
}

function BirthdayRow({ item }: { item: BirthdayReportItem }) {
  const { t } = useTranslation();
  const dateLocale = useDateLocale();
  const contact = birthdayContactLines(item);

  return (
    <TableRow className={cn(item.is_today && 'bg-tertiary-100/45')}>
      <TableCell className={cn('whitespace-nowrap', item.is_today && 'font-semibold')}>
        {birthdayDayLabel(item, dateLocale)}
        {item.is_today ? (
          <BirthdayCake label={t('reports:birthdays.todayLabel')} className='ml-1.5 align-middle' />
        ) : null}
      </TableCell>
      <TableCell className='whitespace-nowrap font-medium'>{item.full_name}</TableCell>
      <TableCell>
        <div className='flex flex-wrap gap-1.5'>
          {item.tags.map(tag => (
            <Badge key={tag} variant={BIRTHDAY_TAG_VARIANT[tag]} size='small'>
              {t(`reports:birthdays.tags.${tag}`)}
            </Badge>
          ))}
        </div>
      </TableCell>
      <TableCell className='min-w-56'>
        {contact.guardian ? <div>{t('reports:birthdays.guardian', { name: contact.guardian })}</div> : null}
        {contact.primary ? <div>{contact.primary}</div> : null}
        {contact.secondary ? <div className='text-muted-foreground'>{contact.secondary}</div> : null}
        {!contact.guardian && !contact.primary && !contact.secondary ? (
          <span className='text-muted-foreground'>{t('reports:birthdays.noContact')}</span>
        ) : null}
      </TableCell>
      <TableCell className='whitespace-nowrap text-right'>
        <Link to={PageURLS.admin.userDetails(item.user_id)} viewTransition>
          <Button color='primary' size='small' variant='flat' className='whitespace-nowrap'>
            {t('reports:birthdays.viewProfile')}
          </Button>
        </Link>
      </TableCell>
    </TableRow>
  );
}
