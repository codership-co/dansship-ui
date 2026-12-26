import { Button } from 'polpo/components';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { instantDay, redeemedItemName, redemptionStatusText, rewardErrorText } from '../rewards';

import { SpinnerLoader } from '@components/loaders';
import { ConfirmDialog } from '@components/modals';
import { ListPagination } from '@components/navigation';
import {
  Input,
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
import { DansshipAPI, type AdminRedemptionsParams, type AdminRewardRedemption } from '@core/api';
import { PageURLS } from '@core/constants';
import { useCallablePromise, usePagedList } from '@hooks';

const SEARCH_DEBOUNCE_MS = 400;

type Action = { type: 'deliver' | 'cancel'; redemption: AdminRewardRedemption };

/** «Canjes»: every redemption; products are delivered or cancelled here. */
export function RedemptionsPanel() {
  const { t, i18n } = useTranslation();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<AdminRedemptionsParams['show']>('pending_pickup');
  const [action, setAction] = useState<Action | null>(null);
  const { items, total, page, pageSize, setPage, isLoading, hasError, reload } = usePagedList<AdminRewardRedemption>(
    params => DansshipAPI.rewardsAdmin.getRedemptions({ ...params, search, show }),
    undefined,
    [search, show],
  );
  const { call: run, isLoading: isRunning } = useCallablePromise(({ type, redemption }: Action) =>
    type === 'deliver'
      ? DansshipAPI.rewardsAdmin.deliverRedemption(redemption.id)
      : DansshipAPI.rewardsAdmin.cancelRedemption(redemption.id),
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [searchInput, setPage]);

  const confirm = async () => {
    if (!action) return;

    const { ok, error } = await run(action);

    if (ok) toast.success(t(action.type === 'deliver' ? 'rewards:admin.delivered' : 'rewards:admin.cancelled'));
    else toast.error(rewardErrorText(i18n, error, 'rewards:admin.actionFailed'));

    setAction(null);

    // The last row of a page leaves the «por recoger» list: go back instead of showing an empty page.
    if (ok && show === 'pending_pickup' && items.length === 1 && page > 1) setPage(page - 1);
    else void reload();
  };

  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-4'>
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <div className='grid gap-2'>
          <Label htmlFor='rewards-search'>{t('rewards:admin.search')}</Label>
          <Input
            id='rewards-search'
            type='search'
            placeholder={t('rewards:admin.searchPlaceholder')}
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
          />
        </div>
        <div className='grid gap-2'>
          <Label htmlFor='rewards-show'>{t('rewards:admin.show')}</Label>
          <Select
            value={show}
            onValueChange={value => {
              setShow(value as AdminRedemptionsParams['show']);
              setPage(1);
            }}
          >
            <SelectTrigger id='rewards-show'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='pending_pickup'>{t('rewards:admin.filter.pending_pickup')}</SelectItem>
              <SelectItem value='all'>{t('rewards:admin.filter.all')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading && !items.length ? (
        <div className='flex justify-center py-8'>
          <SpinnerLoader />
        </div>
      ) : hasError ? (
        <p className='py-8 text-center text-sm text-muted-foreground'>{t('rewards:admin.loadFailed')}</p>
      ) : !items.length ? (
        <p className='py-8 text-center text-sm text-muted-foreground'>{t('rewards:admin.empty')}</p>
      ) : (
        <div
          className={
            isLoading
              ? 'rounded-md border border-border bg-white opacity-60'
              : 'rounded-md border border-border bg-white'
          }
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('rewards:admin.columns.person')}</TableHead>
                <TableHead>{t('rewards:admin.columns.item')}</TableHead>
                <TableHead>{t('rewards:admin.columns.points')}</TableHead>
                <TableHead>{t('rewards:admin.columns.date')}</TableHead>
                <TableHead>{t('rewards:admin.columns.status')}</TableHead>
                <TableHead className='text-right'>{t('rewards:admin.columns.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map(item => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Link
                      to={PageURLS.admin.userRewards(item.user_id)}
                      viewTransition
                      className='font-semibold text-primary hover:underline'
                    >
                      {item.user_name}
                    </Link>
                  </TableCell>
                  <TableCell>{redeemedItemName(t, item.kind, item.item_name)}</TableCell>
                  <TableCell>{item.points_cost}</TableCell>
                  <TableCell>{instantDay(item.created_at)}</TableCell>
                  <TableCell>{redemptionStatusText(t, item, 'admin')}</TableCell>
                  <TableCell>
                    {item.status === 'pending_pickup' ? (
                      <div className='flex justify-end gap-2'>
                        <Button
                          type='button'
                          color='primary'
                          variant='solid'
                          size='small'
                          onClick={() => setAction({ type: 'deliver', redemption: item })}
                        >
                          {t('rewards:admin.deliver')}
                        </Button>
                        <Button
                          type='button'
                          color='primary'
                          variant='text'
                          size='small'
                          onClick={() => setAction({ type: 'cancel', redemption: item })}
                        >
                          {t('rewards:admin.cancel')}
                        </Button>
                      </div>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <ListPagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <ConfirmDialog
        open={action !== null}
        onOpenChange={open => {
          if (!open) setAction(null);
        }}
        onConfirm={confirm}
        title={t(action?.type === 'cancel' ? 'rewards:admin.cancelTitle' : 'rewards:admin.deliverTitle')}
        description={t(action?.type === 'cancel' ? 'rewards:admin.cancelText' : 'rewards:admin.deliverText', {
          item: action?.redemption.item_name ?? '',
          name: action?.redemption.user_name ?? '',
        })}
        confirmLabel={t(action?.type === 'cancel' ? 'rewards:admin.cancelAccept' : 'rewards:admin.deliver')}
        loadingLabel={t('rewards:admin.processing')}
        cancelLabel={t('rewards:admin.back')}
        confirmVariant={action?.type === 'cancel' ? 'destructive' : 'default'}
        isLoading={isRunning}
      />
    </div>
  );
}
