import { format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { SpinnerLoader } from '@components/loaders';
import { ListPagination } from '@components/navigation';
import {
  Badge,
  Card,
  DatePicker,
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
import { DansshipAPI, type InstructorClassItem, type InstructorClassStatus } from '@core/api';
import { PageURLS } from '@core/constants';
import { useDateLocale, usePromise } from '@hooks';

const PAGE_SIZE = 20;
const STATUS_FILTERS = ['all', 'upcoming', 'taught', 'cancelled', 'no_students'] as const;

const STATUS_VARIANT: Record<InstructorClassStatus, NonNullable<ComponentProps<typeof Badge>['variant']>> = {
  upcoming: 'outlineInfo',
  taught: 'outlineActive',
  cancelled: 'destructive',
  no_students: 'outlineNeutral',
};

interface ClassFilters {
  status: (typeof STATUS_FILTERS)[number];
  from: string;
  to: string;
}

const DEFAULT_FILTERS: ClassFilters = { status: 'all', from: '', to: '' };

const toDate = (day: string) => (day ? parseISO(day) : undefined);
const toDay = (date: Date | undefined) => (date ? format(date, 'yyyy-MM-dd') : '');

function StatusBadge({ status }: { status: InstructorClassStatus }) {
  const { t } = useTranslation();

  return (
    <Badge size='small' variant={STATUS_VARIANT[status]}>
      {t(`admin:users.details.instructorClassesTab.statuses.${status}`)}
    </Badge>
  );
}

function RosterLink({ classId, isFullWidth = false }: { classId: string; isFullWidth?: boolean }) {
  const { t } = useTranslation();

  return (
    <Link to={PageURLS.admin.classRoster(classId)} viewTransition>
      <Button
        color='primary'
        size={isFullWidth ? 'regular' : 'small'}
        variant='flat'
        className={isFullWidth ? 'w-full' : undefined}
      >
        {t('admin:users.details.viewRoster')}
      </Button>
    </Link>
  );
}

function useStartTime() {
  const locale = useDateLocale();

  return (startTime: string) => format(parseISO(startTime), 'MMM d, yyyy HH:mm', { locale });
}

function ClassesTable({ classes }: { classes: Array<InstructorClassItem> }) {
  const { t } = useTranslation();
  const formatStart = useStartTime();

  return (
    <div className='hidden rounded-md border bg-white/50 @2xl:block'>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('admin:users.details.columns.class')}</TableHead>
            <TableHead>{t('admin:users.details.columns.startTime')}</TableHead>
            <TableHead>{t('admin:users.details.columns.room')}</TableHead>
            <TableHead>{t('common:status')}</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {classes.map(item => (
            <TableRow key={item.id}>
              <TableCell>{item.class_name}</TableCell>
              <TableCell>{formatStart(item.start_time)}</TableCell>
              <TableCell>{item.room_name}</TableCell>
              <TableCell className='max-w-80 whitespace-normal'>
                <StatusBadge status={item.status} />
                {item.cancellation_reason ? (
                  <p className='m-0 mt-1 text-xs wrap-anywhere text-muted-foreground'>{item.cancellation_reason}</p>
                ) : null}
              </TableCell>
              <TableCell className='text-right'>
                <RosterLink classId={item.id} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ClassCards({ classes }: { classes: Array<InstructorClassItem> }) {
  const { t } = useTranslation();
  const formatStart = useStartTime();

  return (
    <div className='grid gap-3 @2xl:hidden'>
      {classes.map(item => (
        <Card key={item.id} className='gap-2 border-border bg-white/50 p-4 text-foreground'>
          <div className='flex items-start justify-between gap-3'>
            <span className='font-semibold'>{item.class_name}</span>
            <StatusBadge status={item.status} />
          </div>
          <span className='text-sm text-muted-foreground'>
            {formatStart(item.start_time)} · {item.room_name}
          </span>
          {item.cancellation_reason ? (
            <p className='m-0 text-sm wrap-anywhere'>
              {t('admin:users.details.instructorClassesTab.reason', { reason: item.cancellation_reason })}
            </p>
          ) : null}
          <RosterLink classId={item.id} isFullWidth />
        </Card>
      ))}
    </div>
  );
}

function ClassesFilters({ values, onChange }: { values: ClassFilters; onChange: (values: ClassFilters) => void }) {
  const { t } = useTranslation();
  const from = toDate(values.from);
  const to = toDate(values.to);

  return (
    <div className='grid gap-3'>
      <div className='grid grid-cols-2 items-start gap-3 @2xl:max-w-2xl @2xl:grid-cols-3'>
        <div className='col-span-2 grid gap-1.5 @2xl:col-span-1'>
          <Label htmlFor='instructor-classes-status'>{t('admin:users.details.instructorClassesTab.status')}</Label>
          <Select
            value={values.status}
            onValueChange={status => onChange({ ...values, status: status as ClassFilters['status'] })}
          >
            <SelectTrigger id='instructor-classes-status'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map(status => (
                <SelectItem key={status} value={status}>
                  {t(`admin:users.details.instructorClassesTab.filters.${status}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className='grid grid-cols-1 gap-1.5 [&_svg]:shrink-0'>
          <Label>{t('admin:users.details.instructorClassesTab.from')}</Label>
          <DatePicker
            boundary='local'
            date={from}
            dateFormat='d MMM yyyy'
            disabled={to ? { after: to } : undefined}
            placeholder={t('admin:users.details.instructorClassesTab.pickDate')}
            onDateChange={date => onChange({ ...values, from: toDay(date) })}
          />
        </div>
        <div className='grid grid-cols-1 gap-1.5 [&_svg]:shrink-0'>
          <Label>{t('admin:users.details.instructorClassesTab.to')}</Label>
          <DatePicker
            boundary='local'
            date={to}
            dateFormat='d MMM yyyy'
            disabled={from ? { before: from } : undefined}
            placeholder={t('admin:users.details.instructorClassesTab.pickDate')}
            onDateChange={date => onChange({ ...values, to: toDay(date) })}
          />
        </div>
      </div>
      {values.from || values.to ? (
        <Button
          color='primary'
          variant='text'
          size='small'
          type='button'
          className='justify-self-start'
          onClick={() => onChange({ ...values, from: '', to: '' })}
        >
          {t('admin:users.details.instructorClassesTab.clearDates')}
        </Button>
      ) : null}
    </div>
  );
}

export function UserInstructorClassesTab({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const { response, isLoading, error, reFetch } = usePromise(
    () =>
      DansshipAPI.schedulesAdmin.getInstructorClasses(userId, {
        status: filters.status === 'all' ? undefined : filters.status,
        from: filters.from || undefined,
        to: filters.to || undefined,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      }),
    !!userId,
    [userId, filters, page],
  );
  const classes = response?.data?.items ?? [];
  const hasFailed = Boolean(error) || response?.ok === false;

  const handleFiltersChange = (next: ClassFilters) => {
    setFilters(next);
    setPage(1);
  };

  const renderClasses = () => {
    if (isLoading || (!response && !hasFailed)) {
      return (
        <div className='grid place-content-center py-12'>
          <SpinnerLoader message={t('admin:users.details.loading')} />
        </div>
      );
    }

    if (hasFailed) {
      return (
        <div
          role='alert'
          className='grid justify-items-center gap-3 rounded-md border bg-white/50 px-4 py-8 text-center'
        >
          <p className='m-0 text-sm'>{t('admin:users.details.instructorClassesTab.loadFailed')}</p>
          <Button
            color='primary'
            variant='outlined'
            size='small'
            type='button'
            onClick={() => void reFetch().catch(() => undefined)}
          >
            {t('admin:users.details.instructorClassesTab.retry')}
          </Button>
        </div>
      );
    }

    if (!classes.length) {
      return (
        <p className='py-8 text-center text-sm text-muted-foreground'>
          {t('admin:users.details.instructorClassesTab.empty')}
        </p>
      );
    }

    return (
      <>
        <ClassesTable classes={classes} />
        <ClassCards classes={classes} />
        <ListPagination page={page} pageSize={PAGE_SIZE} total={response?.data?.total ?? 0} onPageChange={setPage} />
      </>
    );
  };

  return (
    <div className='@container grid gap-4'>
      <ClassesFilters values={filters} onChange={handleFiltersChange} />
      {renderClasses()}
    </div>
  );
}
