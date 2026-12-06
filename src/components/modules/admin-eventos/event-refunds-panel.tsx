import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { EventRefundDialog } from './event-refund-dialog';

import { SpinnerLoader } from '@components/loaders';
import { AdminPaymentReviewModal } from '@components/modules/admin-payments';
import { Badge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import {
  DansshipAPI,
  participationErrorMessage,
  toNumber,
  type AdminPaymentReviewPayload,
  type EventRefundRow,
  type PaymentIntent,
} from '@core/api';
import { cn, formatPrice } from '@helpers';
import { usePromise } from '@hooks';

const COPY = 'eventos:lifecycle.refunds';

type RefundFilter = 'all' | 'due' | 'done';

const FILTER_ROWS: Record<RefundFilter, (row: EventRefundRow) => boolean> = {
  all: () => true,
  due: row => row.status === 'due',
  done: row => row.status === 'refunded',
};

function RefundStatusBadge({ row }: { row: EventRefundRow }) {
  const { t } = useTranslation();

  if (row.status === 'due') {
    return (
      <Badge variant='outlineTertiary' size='small'>
        {t(`${COPY}.statuses.due`)}
      </Badge>
    );
  }

  if (row.status === 'in_review') {
    return (
      <Badge variant='outlineNeutral' size='small'>
        {t(`${COPY}.statuses.in_review`)}
      </Badge>
    );
  }

  return (
    <Badge variant='outlineActive' size='small'>
      {t(`${COPY}.statuses.${row.refund_method ?? 'outside'}`)}
    </Badge>
  );
}

/** Where the money came from: cash, or cash plus wallet. */
function PaidWith({ row }: { row: EventRefundRow }) {
  const { t } = useTranslation();
  const wallet = toNumber(row.wallet_amount);

  return (
    <>
      <span className='block font-semibold'>{formatPrice(toNumber(row.total), 'COP')}</span>
      <span className='block text-xs text-muted-foreground'>
        {wallet > 0
          ? t(`${COPY}.split`, {
              cash: formatPrice(toNumber(row.cash_amount), 'COP'),
              wallet: formatPrice(wallet, 'COP'),
            })
          : t(`${COPY}.cashOnly`)}
      </span>
    </>
  );
}

/** A cancelled event's payments: each person is solved on their own, always by the full amount (ADR-070). */
export function EventRefundsPanel({ eventId, onChanged }: { eventId: string; onChanged?: () => void }) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<RefundFilter>('all');
  const [refunding, setRefunding] = useState<EventRefundRow | null>(null);
  const [intent, setIntent] = useState<PaymentIntent | null>(null);
  const [busy, setBusy] = useState(false);
  const { response, isLoading, reFetch } = usePromise(() => DansshipAPI.eventosAdmin.listRefunds(eventId), true, [
    eventId,
  ]);
  const data = response?.ok ? response.data : null;

  const refresh = async () => {
    await reFetch();
    onChanged?.();
  };

  const undo = async (row: EventRefundRow) => {
    setBusy(true);
    try {
      const { ok, error } = await DansshipAPI.participationAdmin.setRefundedOutside(row.signup_id, false);

      if (!ok) {
        toast.error(participationErrorMessage(error, t, `${COPY}.failed`));

        return;
      }

      toast.success(t(`${COPY}.undone`));
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const openReview = async (intentId: string) => {
    const { ok, data: detail } = await DansshipAPI.paymentsAdmin.getAdminPaymentDetail(intentId);

    if (ok && detail) setIntent(detail);
    else toast.error(t('eventos:participation.people.reviewFailed'));
  };

  const review = async (id: string, payload: AdminPaymentReviewPayload) => {
    setBusy(true);
    try {
      const { ok } = await DansshipAPI.paymentsAdmin.reviewPayment(id, payload);

      if (!ok) {
        toast.error(t('payments:admin.reviewFailedDesc'));

        return;
      }

      toast.success(t(payload.action === 'approve' ? `${COPY}.approved` : 'payments:admin.reviewSuccess'));
      setIntent(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  if (isLoading && !data) return <SpinnerLoader />;

  if (!data) return <p className='m-0 text-sm text-muted-foreground'>{t(`${COPY}.loadFailed`)}</p>;

  if (data.rows.length === 0) return null;

  const rows = data.rows.filter(FILTER_ROWS[filter]);
  const filters: Array<{ value: RefundFilter; count: number }> = [
    { value: 'all', count: data.rows.length },
    { value: 'due', count: data.due_count },
    { value: 'done', count: data.refunded_count },
  ];

  return (
    <div className='grid gap-4'>
      <div className='flex flex-wrap gap-2' role='group' aria-label={t(`${COPY}.filter`)}>
        {filters.map(item => (
          <button
            key={item.value}
            type='button'
            aria-pressed={filter === item.value}
            onClick={() => setFilter(item.value)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary',
              filter === item.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-white',
            )}
          >
            {t(`${COPY}.${item.value}`, { count: item.count })}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className='m-0 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground'>
          {t(`${COPY}.emptyFilter`)}
        </p>
      ) : (
        <div className='overflow-x-auto rounded-xl border border-border bg-white'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t(`${COPY}.person`)}</TableHead>
                <TableHead>{t(`${COPY}.total`)}</TableHead>
                <TableHead>{t(`${COPY}.status`)}</TableHead>
                <TableHead>{t(`${COPY}.actions`)}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(row => {
                const proofIntent = row.payment_intent_id;

                return (
                  <TableRow key={row.signup_id}>
                    <TableCell>
                      <span className='block font-semibold'>{row.person_name}</span>
                      {row.email ? <span className='block text-xs text-muted-foreground'>{row.email}</span> : null}
                    </TableCell>
                    <TableCell>
                      <PaidWith row={row} />
                    </TableCell>
                    <TableCell>
                      <RefundStatusBadge row={row} />
                    </TableCell>
                    <TableCell>
                      {row.status === 'due' ? (
                        <Button
                          type='button'
                          variant='solid'
                          color='primary'
                          size='small'
                          disabled={busy}
                          onClick={() => setRefunding(row)}
                        >
                          {t(`${COPY}.refund`)}
                        </Button>
                      ) : null}
                      {row.status === 'in_review' && proofIntent ? (
                        <Button
                          type='button'
                          variant='outlined'
                          color='primary'
                          size='small'
                          disabled={busy}
                          onClick={() => void openReview(proofIntent)}
                        >
                          {t(`${COPY}.review`)}
                        </Button>
                      ) : null}
                      {row.status === 'refunded' && row.refund_method !== 'wallet' ? (
                        <Button
                          type='button'
                          variant='text'
                          color='primary'
                          size='small'
                          disabled={busy}
                          onClick={() => void undo(row)}
                        >
                          {t(`${COPY}.undo`)}
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      {refunding ? (
        <EventRefundDialog
          row={refunding}
          onClose={() => setRefunding(null)}
          onRefunded={() => {
            setRefunding(null);
            void refresh();
          }}
        />
      ) : null}
      <AdminPaymentReviewModal
        open={Boolean(intent)}
        intent={intent}
        onOpenChange={open => {
          if (!open) setIntent(null);
        }}
        onReview={review}
        isReviewing={busy}
        onSynced={() => void refresh()}
      />
    </div>
  );
}
