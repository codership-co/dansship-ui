import { addDays, format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { SpinnerLoader } from '@components/loaders';
import {
  FreezeSubscriptionDialog,
  type FreezeDialogMode,
} from '@components/modules/payments/freeze-subscription-dialog';
import {
  Badge,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from '@components/ui';
import {
  DansshipAPI,
  type ActiveSubscription,
  type ExtendSubscriptionPayload,
  type FreezeHistoryItem,
} from '@core/api';
import { formatFreezeDay } from '@helpers';
import { useCallablePromise, useDateLocale, usePromise } from '@hooks';

const EXTENDABLE_STATUSES = new Set(['active', 'expired']);
const DEFAULT_EXTEND_DAYS = '15';

const canExtend = (subscription: ActiveSubscription) => EXTENDABLE_STATUSES.has(subscription.status);

/** One line of the freeze history (subscription_history), with its hour for the audit. */
function freezeHistoryText(
  event: FreezeHistoryItem,
  t: (key: string, options?: Record<string, unknown>) => string,
  day: (value: string) => string,
): string {
  const options = { count: event.days, date: event.start_date ? day(event.start_date) : '—' };

  switch (event.action) {
    case 'started':
      return event.automatic
        ? t('subscriptions:freeze.historyStartedAuto', options)
        : t('subscriptions:freeze.historyStarted', options);
    case 'scheduled':
      return t('subscriptions:freeze.historyScheduled', options);
    case 'rescheduled':
      return t('subscriptions:freeze.historyRescheduled', options);
    case 'schedule_cancelled':
      return event.automatic
        ? t('subscriptions:freeze.historyScheduleDropped')
        : t('subscriptions:freeze.historyScheduleCancelled');
    default:
      return t('subscriptions:freeze.historyEnded', options);
  }
}

interface UserSubscriptionsTabProps {
  userId: string;
  /** The student's name, for the freeze dialog's copy. */
  personName?: string | null;
  /** Opens the student's Reservas tab (freeze conflicts). */
  onGoBookings?: () => void;
}

export function UserSubscriptionsTab({ userId, personName, onGoBookings }: UserSubscriptionsTabProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const { response, isLoading, reFetch } = usePromise(
    () => DansshipAPI.subscriptionsAdmin.getUserSubscriptions(userId),
    !!userId,
  );
  const subscriptions = response?.data ?? [];
  const [subscriptionToExtend, setSubscriptionToExtend] = useState<ActiveSubscription | null>(null);
  const [freezeTarget, setFreezeTarget] = useState<ActiveSubscription | null>(null);
  const [freezeMode, setFreezeMode] = useState<FreezeDialogMode>('freeze');
  const [detailEvents, setDetailEvents] = useState<Array<FreezeHistoryItem> | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [days, setDays] = useState(DEFAULT_EXTEND_DAYS);
  const [reason, setReason] = useState('');

  const { call: extendSubscription, isLoading: isExtending } = useCallablePromise(
    (subscriptionId: string, payload: ExtendSubscriptionPayload) =>
      DansshipAPI.subscriptionsAdmin.extend(subscriptionId, payload),
  );

  const parsedDays = Number(days);
  const canSubmit = Boolean(reason.trim()) && Number.isInteger(parsedDays) && parsedDays >= 1 && parsedDays <= 365;
  const proposedExpiration =
    subscriptionToExtend?.expiration_date && Number.isInteger(parsedDays) && parsedDays >= 1
      ? format(addDays(parseISO(subscriptionToExtend.expiration_date), parsedDays), 'MMM d, yyyy', { locale })
      : null;

  const openExtendDialog = (subscription: ActiveSubscription) => {
    setSubscriptionToExtend(subscription);
    setDays(DEFAULT_EXTEND_DAYS);
    setReason('');
  };

  const handleConfirmExtend = async () => {
    if (!subscriptionToExtend || !canSubmit) return;

    try {
      const { ok } = await extendSubscription(subscriptionToExtend.id, {
        days: parsedDays,
        reason: reason.trim(),
      });

      if (!ok) {
        toast.error(t('admin:users.details.extend.failed'));

        return;
      }

      toast.success(t('admin:users.details.extend.success'));
      setSubscriptionToExtend(null);
      void reFetch();
    } catch {
      toast.error(t('admin:users.details.extend.failed'));
    }
  };

  // The dialog stays mounted across reloads, so its success screen survives the refetch after a save.
  const freezeDialog = (
    <FreezeSubscriptionDialog
      subscription={freezeTarget ? (subscriptions.find(item => item.id === freezeTarget.id) ?? freezeTarget) : null}
      mode={freezeMode}
      audience='admin'
      personName={personName}
      onGoBookings={onGoBookings}
      onClose={() => setFreezeTarget(null)}
      onDone={() => void reFetch()}
    />
  );

  // A reload after a change keeps the table on screen; the spinner is only for the first load.
  if (isLoading && !response) {
    return (
      <div className='grid place-content-center py-12'>
        <SpinnerLoader message={t('admin:users.details.loading')} />
      </div>
    );
  }

  if (!subscriptions.length) {
    return (
      <>
        <p className='py-8 text-center text-sm text-muted-foreground'>{t('admin:users.details.emptySubscriptions')}</p>
        {freezeDialog}
      </>
    );
  }

  return (
    <>
      <div className='rounded-md border bg-white/50'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('admin:users.details.columns.plan')}</TableHead>
              <TableHead>{t('common:status')}</TableHead>
              <TableHead>{t('admin:users.details.columns.remaining')}</TableHead>
              <TableHead>{t('admin:users.details.columns.starts')}</TableHead>
              <TableHead>{t('admin:users.details.columns.expires')}</TableHead>
              <TableHead>{t('subscriptions:freeze.columnTitle')}</TableHead>
              <TableHead>{t('admin:users.details.columns.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {subscriptions.map(subscription => (
              <TableRow key={subscription.id}>
                <TableCell>{subscription.plan_name_snapshot}</TableCell>
                <TableCell>
                  {subscription.status === 'frozen' ? (
                    <Badge variant='outlineInfo' size='small'>
                      {t('subscriptions:freeze.badge')}
                    </Badge>
                  ) : (
                    subscription.status
                  )}
                </TableCell>
                <TableCell>{subscription.remaining_classes ?? t('subscriptions:unlimitedClasses')}</TableCell>
                <TableCell>
                  {subscription.start_date ? format(parseISO(subscription.start_date), 'MMM d, yyyy', { locale }) : '-'}
                </TableCell>
                <TableCell>
                  {subscription.expiration_date
                    ? format(parseISO(subscription.expiration_date), 'MMM d, yyyy', { locale })
                    : '-'}
                </TableCell>
                <TableCell>
                  {subscription.status === 'frozen' ? (
                    <span className='grid'>
                      {t('subscriptions:freeze.columnFrozen')}
                      {subscription.frozen_until ? (
                        <small className='text-muted-foreground'>
                          {t('subscriptions:freeze.columnFrozenBack', {
                            date: formatFreezeDay(subscription.frozen_until, locale),
                          })}
                        </small>
                      ) : null}
                    </span>
                  ) : subscription.status === 'active' && subscription.scheduled_freeze ? (
                    <span className='grid'>
                      {t('subscriptions:freeze.badgeScheduled')}
                      <small className='text-muted-foreground'>
                        {t('subscriptions:freeze.columnScheduledRange', {
                          from: formatFreezeDay(subscription.scheduled_freeze.start_date, locale),
                          to: formatFreezeDay(subscription.scheduled_freeze.last_day, locale),
                        })}
                      </small>
                    </span>
                  ) : subscription.status === 'active' ? (
                    !subscription.freeze_enabled_snapshot || (subscription.freeze_limit_snapshot ?? 0) === 0 ? (
                      t('subscriptions:freeze.columnNotIncluded')
                    ) : (subscription.freezes_used ?? 0) >= (subscription.freeze_limit_snapshot ?? 0) ? (
                      t('subscriptions:freeze.columnUsed')
                    ) : (
                      t('subscriptions:freeze.columnAvailable')
                    )
                  ) : (
                    '-'
                  )}
                </TableCell>
                <TableCell>
                  <div className='flex flex-wrap gap-2'>
                    {subscription.status === 'active' && subscription.scheduled_freeze ? (
                      <Button
                        color='primary'
                        variant='outlined'
                        size='small'
                        type='button'
                        onClick={() => {
                          setFreezeMode('scheduled');
                          setFreezeTarget(subscription);
                        }}
                      >
                        {t('subscriptions:freeze.viewScheduled')}
                      </Button>
                    ) : null}
                    {subscription.can_freeze && !subscription.scheduled_freeze ? (
                      <Button
                        color='primary'
                        variant='outlined'
                        size='small'
                        type='button'
                        onClick={() => {
                          setFreezeMode('freeze');
                          setFreezeTarget(subscription);
                        }}
                      >
                        {t('subscriptions:freeze.action')}
                      </Button>
                    ) : null}
                    {subscription.can_unfreeze ? (
                      <Button
                        color='primary'
                        variant='outlined'
                        size='small'
                        type='button'
                        onClick={() => {
                          setFreezeMode('unfreeze');
                          setFreezeTarget(subscription);
                        }}
                      >
                        {t('subscriptions:freeze.unfreezeAction')}
                      </Button>
                    ) : null}
                    <Button
                      color='primary'
                      variant='text'
                      size='small'
                      type='button'
                      onClick={() => {
                        if (detailId === subscription.id) {
                          setDetailId(null);
                          setDetailEvents(null);

                          return;
                        }

                        setDetailId(subscription.id);
                        void DansshipAPI.subscriptionsAdmin.getDetail(subscription.id).then(result => {
                          setDetailEvents(result.data?.freeze_events ?? []);
                        });
                      }}
                    >
                      {detailId === subscription.id
                        ? t('subscriptions:freeze.hideDetail')
                        : t('subscriptions:freeze.viewDetail')}
                    </Button>
                    {canExtend(subscription) ? (
                      <Button
                        color='primary'
                        variant='outlined'
                        size='small'
                        type='button'
                        onClick={() => openExtendDialog(subscription)}
                      >
                        {t('admin:users.details.extend.action')}
                      </Button>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {detailId && detailEvents ? (
        <div className='mt-4 rounded-md border p-4'>
          <h3 className='m-0 text-base font-semibold'>{t('subscriptions:freeze.historyTitle')}</h3>
          {detailEvents.length === 0 ? (
            <p className='mt-2 text-sm text-muted-foreground'>{t('subscriptions:freeze.historyEmpty')}</p>
          ) : (
            <ul className='mt-2 grid gap-2 text-sm'>
              {detailEvents.map(event => (
                <li key={`${event.at}-${event.action}`}>
                  {format(parseISO(event.at), 'MMM d, yyyy h:mm a', { locale })} ·{' '}
                  {t(`subscriptions:freeze.actor.${event.actor}`)} ·{' '}
                  {freezeHistoryText(event, t, value => formatFreezeDay(value, locale))}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {freezeDialog}

      <Dialog
        open={subscriptionToExtend !== null}
        onOpenChange={open => {
          if (!open && !isExtending) setSubscriptionToExtend(null);
        }}
      >
        <DialogContent className='sm:max-w-106.25'>
          <DialogHeader>
            <DialogTitle>{t('admin:users.details.extend.title')}</DialogTitle>
            <DialogDescription>
              {t('admin:users.details.extend.description', {
                plan: subscriptionToExtend?.plan_name_snapshot ?? '-',
                expires: subscriptionToExtend?.expiration_date
                  ? format(parseISO(subscriptionToExtend.expiration_date), 'MMM d, yyyy', { locale })
                  : '-',
              })}
              {proposedExpiration
                ? ` ${t('admin:users.details.extend.newExpiration', { date: proposedExpiration })}`
                : null}
            </DialogDescription>
          </DialogHeader>
          <div className='grid gap-4'>
            <div className='grid gap-1.5'>
              <Label htmlFor='extend-days'>{t('admin:users.details.extend.days')}</Label>
              <Input
                id='extend-days'
                type='number'
                min={1}
                max={365}
                value={days}
                onChange={event => setDays(event.target.value)}
                disabled={isExtending}
              />
            </div>
            <div className='grid gap-1.5'>
              <Label htmlFor='extend-reason'>{t('admin:users.details.extend.reason')}</Label>
              <Textarea
                id='extend-reason'
                value={reason}
                onChange={event => setReason(event.target.value)}
                placeholder={t('admin:users.details.extend.reasonPlaceholder')}
                disabled={isExtending}
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              color='primary'
              variant='outlined'
              type='button'
              onClick={() => setSubscriptionToExtend(null)}
              disabled={isExtending}
            >
              {t('common:cancel')}
            </Button>
            <Button
              color='primary'
              variant='solid'
              type='button'
              onClick={() => void handleConfirmExtend()}
              disabled={!canSubmit || isExtending}
            >
              {t('admin:users.details.extend.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
