import { Button } from 'polpo/components';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { instantDay, movementText, redeemedItemName, redemptionStatusText, rewardErrorText } from './reward-text';

import { SpinnerLoader } from '@components/loaders';
import { ConfirmDialog } from '@components/modals';
import { ListPagination } from '@components/navigation';
import { Card, CardContent } from '@components/ui';
import { DansshipAPI, type RewardMovement, type RewardRedemption } from '@core/api';
import { PageURLS } from '@core/constants';
import { cn } from '@helpers';
import { useCallablePromise, usePagedList } from '@hooks';

const PAGE_SIZE = 5;

/** «Historial»: redemptions and every movement of points, five per page. */
export function RewardsHistoryTab({ onChanged }: { onChanged: () => void }) {
  const { t, i18n } = useTranslation();
  // A cancelled redemption changes both lists: remounting reads them again.
  const [version, setVersion] = useState(0);
  const [toCancel, setToCancel] = useState<RewardRedemption | null>(null);
  const { call: cancel, isLoading: isCancelling } = useCallablePromise((id: string) =>
    DansshipAPI.rewards.cancelRedemption(id),
  );

  const confirmCancel = async () => {
    if (!toCancel) return;

    const { ok, error } = await cancel(toCancel.id);

    if (ok) toast.success(t('rewards:history.cancelled'));
    else toast.error(rewardErrorText(i18n, error, 'rewards:errors.cancel'));

    setToCancel(null);
    setVersion(previous => previous + 1);
    onChanged();
  };

  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-6'>
      <RedemptionList key={`redemptions-${version}`} onCancel={setToCancel} />
      <MovementList key={`movements-${version}`} />

      <ConfirmDialog
        open={toCancel !== null}
        onOpenChange={open => {
          if (!open) setToCancel(null);
        }}
        onConfirm={confirmCancel}
        title={t('rewards:history.cancelTitle')}
        description={t('rewards:history.cancelText', {
          name: toCancel?.item_name ?? '',
          count: toCancel?.points_cost ?? 0,
        })}
        confirmLabel={t('rewards:history.cancel')}
        loadingLabel={t('rewards:history.cancelling')}
        cancelLabel={t('rewards:confirm.back')}
        confirmVariant='destructive'
        isLoading={isCancelling}
      />
    </div>
  );
}

function RedemptionList({ onCancel }: { onCancel: (redemption: RewardRedemption) => void }) {
  const { t } = useTranslation();
  const list = usePagedList<RewardRedemption>(params => DansshipAPI.rewards.getRedemptions(params), PAGE_SIZE);

  return (
    <HistoryCard title={t('rewards:history.redemptions')} empty={t('rewards:history.noRedemptions')} list={list}>
      {list.items.map(item => (
        <li key={item.id} className='flex flex-wrap items-center justify-between gap-3 py-3'>
          <div className='min-w-0 flex-[1_1_200px]'>
            <p className='m-0 font-semibold'>{redeemedItemName(t, item.kind, item.item_name)}</p>
            <p className='m-0 text-sm text-muted-foreground'>
              {t('rewards:cost', { count: item.points_cost })} · {redemptionStatusText(t, item)}
            </p>
          </div>
          {item.status === 'available' ? (
            <Link to={PageURLS.classes} viewTransition>
              <Button type='button' color='primary' variant='solid' size='small'>
                {t('rewards:history.book')}
              </Button>
            </Link>
          ) : null}
          {item.status === 'pending_pickup' ? (
            <Button type='button' color='primary' variant='text' size='small' onClick={() => onCancel(item)}>
              {t('rewards:history.cancel')}
            </Button>
          ) : null}
        </li>
      ))}
    </HistoryCard>
  );
}

function MovementList() {
  const { t } = useTranslation();
  const list = usePagedList<RewardMovement>(params => DansshipAPI.rewards.getMovements(params), PAGE_SIZE);

  return (
    <HistoryCard title={t('rewards:history.movements')} empty={t('rewards:history.noMovements')} list={list}>
      {list.items.map(item => (
        <li key={item.id} className='flex items-center justify-between gap-3 py-3'>
          <div className='min-w-0'>
            <p className='m-0 text-sm font-medium'>{movementText(t, item)}</p>
            <p className='m-0 text-sm text-muted-foreground'>{instantDay(item.occurred_at)}</p>
          </div>
          <strong className={cn('flex-none', item.points > 0 && 'text-primary')}>{signedPoints(item.points)}</strong>
        </li>
      ))}
    </HistoryCard>
  );
}

export const signedPoints = (points: number): string => (points > 0 ? `+${points}` : `${points}`);

function HistoryCard({
  title,
  empty,
  list,
  children,
}: {
  title: string;
  empty: string;
  list: ReturnType<typeof usePagedList<unknown>>;
  children: ReactNode;
}) {
  const { t } = useTranslation();

  return (
    <Card className='py-5'>
      <CardContent className='grid gap-3 px-5'>
        <h3 className='m-0 text-lg font-semibold'>{title}</h3>
        {list.isLoading && !list.items.length ? (
          <div className='grid place-content-center py-6'>
            <SpinnerLoader />
          </div>
        ) : list.hasError ? (
          <p className='m-0 text-sm text-muted-foreground'>{t('rewards:history.loadFailed')}</p>
        ) : list.items.length ? (
          <ul className={cn('m-0 list-none divide-y p-0', list.isLoading && 'opacity-60')}>{children}</ul>
        ) : (
          <p className='m-0 text-sm text-muted-foreground'>{empty}</p>
        )}
        <ListPagination page={list.page} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} />
      </CardContent>
    </Card>
  );
}
