import { format } from 'date-fns';
import { Button } from 'polpo/components';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';
import { Link } from 'react-router';

import { PURCHASE_TYPE_OPTIONS, STATUS_OPTIONS } from './payment-filter-options';

import { SpinnerLoader } from '@components/loaders';
import { PaymentStatusBadge } from '@components/modules';
import {
  Badge,
  Card,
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
  CardContent,
  CardHeader,
  CardTitle,
} from '@components/ui';
import { DansshipAPI, PaymentStatus, type PurchaseType } from '@core/api';
import { PageURLS } from '@core/constants';
import {
  formatPrice,
  paymentMethodLabelKey,
  paymentPurchaseLabel,
  purchaseTypeLabel,
  purchaseTypeLabelKey,
} from '@helpers';
import { useDateLocale, usePromise } from '@hooks';

const PAGE_SIZE = 20;

/** Read-only payments of one person. */
export function AdminPaymentList({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | PurchaseType>('all');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, typeFilter, userId]);

  const filters = useMemo(
    () => ({
      status: statusFilter === 'all' ? undefined : statusFilter,
      purchase_type: typeFilter === 'all' ? undefined : typeFilter,
      user_id: userId,
    }),
    [statusFilter, typeFilter, userId],
  );

  const { response: payments, isLoading } = usePromise(
    () => DansshipAPI.paymentsAdmin.getAdminPayments(filters, page, PAGE_SIZE),
    true,
    [filters, page],
  );
  // The payments of one person never include refunds made outside the app.
  const items = (payments?.data?.items ?? []).filter(item => item.kind !== 'outside_refund');
  const total = payments?.data?.total ?? 0;
  const canGoPrev = page > 1;
  const canGoNext = page * PAGE_SIZE < total;

  // Only block the whole card on the first load, so the filter select stays mounted while refetching.
  if (isLoading && !payments) {
    return (
      <Card>
        <div className='flex justify-center p-8'>
          <SpinnerLoader />
        </div>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t('payments:admin.title')}</CardTitle>
        </CardHeader>

        <CardContent className='space-y-4'>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <div className='w-full max-w-xs'>
              <Select value={statusFilter} onValueChange={value => setStatusFilter(value as 'all' | PaymentStatus)}>
                <SelectTrigger>
                  <SelectValue placeholder={t('payments:admin.filter.status')} />
                </SelectTrigger>

                <SelectContent>
                  {STATUS_OPTIONS.map(option => (
                    <SelectItem key={option.value} value={option.value}>
                      {t(option.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className='w-full max-w-xs'>
              <Select value={typeFilter} onValueChange={value => setTypeFilter(value as 'all' | PurchaseType)}>
                <SelectTrigger>
                  <SelectValue placeholder={t('payments:admin.filter.type')} />
                </SelectTrigger>

                <SelectContent>
                  {PURCHASE_TYPE_OPTIONS.map(option => (
                    <SelectItem key={option.value} value={option.value}>
                      {t(option.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <p className='text-sm text-gray-500'>{t('payments:admin.total', { count: total })}</p>
          </div>

          <div className='rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('payments:userLabel')}</TableHead>
                  <TableHead>{t('payments:planLabel')}</TableHead>
                  <TableHead>{t('common:type')}</TableHead>
                  <TableHead>{t('payments:total')}</TableHead>
                  <TableHead>{t('payments:methodLabel')}</TableHead>
                  <TableHead>{t('common:status')}</TableHead>
                  <TableHead>{t('payments:createdAt')}</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className='py-6 text-center text-gray-500'>
                      {t('payments:admin.empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map(intent => {
                    const purchaseLabel = paymentPurchaseLabel(intent);
                    const userEmail = intent.user?.human_identifier ?? intent.user?.name ?? t('common:noData');

                    return (
                      <TableRow key={intent.id}>
                        <TableCell>
                          <Link
                            to={PageURLS.admin.userDetails(userId)}
                            viewTransition
                            className='text-primary underline'
                          >
                            {userEmail}
                          </Link>
                        </TableCell>

                        <TableCell>{purchaseLabel}</TableCell>

                        <TableCell>
                          <div className='flex flex-wrap items-center gap-2'>
                            <span>
                              {t(purchaseTypeLabelKey(intent.purchase_type), {
                                defaultValue: purchaseTypeLabel(intent.purchase_type),
                              })}
                            </span>
                            {intent.is_gift ? (
                              <Badge variant='outlineTertiary' size='small'>
                                {t('payments:admin.giftBadge')}
                              </Badge>
                            ) : null}
                            {intent.is_duo ? (
                              <Badge variant='outlineTertiary' size='small'>
                                {t('payments:admin.duoBadge')}
                              </Badge>
                            ) : null}
                          </div>
                        </TableCell>

                        <TableCell>{formatPrice(intent.amount, intent.currency)}</TableCell>

                        <TableCell>{t(paymentMethodLabelKey(intent.payment_method_type))}</TableCell>

                        <TableCell>
                          <PaymentStatusBadge status={intent.status} />
                        </TableCell>

                        <TableCell>{format(new Date(intent.created_at), 'MMM d, yyyy', { locale })}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <div className='flex flex-wrap items-center justify-end gap-2'>
            <Button
              color='primary'
              size='small'
              variant='flat'
              disabled={!canGoPrev || isLoading}
              onClick={() => setPage(current => Math.max(1, current - 1))}
            >
              <LuChevronLeft className='h-4 w-4' />
              {t('admin:users.pagination.prev')}
            </Button>
            <Button
              color='primary'
              size='small'
              variant='flat'
              disabled={!canGoNext || isLoading}
              onClick={() => setPage(current => current + 1)}
            >
              {t('admin:users.pagination.next')}
              <LuChevronRight className='h-4 w-4' />
            </Button>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
