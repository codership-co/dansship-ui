import { format, isFuture, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuActivity, LuCalendarDays, LuTicket, LuClock, LuLayers } from 'react-icons/lu';
import { useNavigate } from 'react-router';

import { FreezeSubscriptionDialog, type FreezeDialogMode } from './freeze-subscription-dialog';

import { Container, SectionEmpty } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@components/ui';
import { useStudentSession } from '@contexts';
import { type ActiveSubscription, type SubscriptionStatus } from '@core/api';
import { PageURLS } from '@core/constants';
import {
  colombiaCalendarDaysUntil,
  formatFreezeCardDay,
  formatFreezeShortDate,
  freezeDaysBetween,
  frozenPlanExpectedExpiration,
  resolvePlanDisplayName,
  toColombiaDateKey,
} from '@helpers';
import { useDateLocale } from '@hooks';

import type { Translate } from '@core/translate.types';

function statusBadgeVariant(status: SubscriptionStatus): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (status === 'active') return 'default';

  if (status === 'canceled') return 'destructive';

  if (status === 'pending_payment') return 'outline';

  return 'secondary';
}

function sortSubscriptions(subscriptions: Array<ActiveSubscription>): Array<ActiveSubscription> {
  return [...subscriptions].sort((a, b) => {
    const order: Record<SubscriptionStatus, number> = {
      pending_payment: 0,
      active: 1,
      frozen: 2,
      expired: 3,
      completed: 4,
      canceled: 5,
    };
    const aOrder = a.status === 'active' && isFuture(new Date(a.start_date)) ? 2 : order[a.status];
    const bOrder = b.status === 'active' && isFuture(new Date(b.start_date)) ? 2 : order[b.status];

    if (aOrder !== bOrder) return aOrder - bOrder;

    return new Date(a.expiration_date).getTime() - new Date(b.expiration_date).getTime();
  });
}

function expirationLabel(daysLeft: number, t: Translate): string {
  if (daysLeft < 0) return t('subscriptions:expired');

  if (daysLeft === 0) return t('subscriptions:expiresToday');

  if (daysLeft === 1) return t('subscriptions:expiresTomorrow');

  return t('subscriptions:daysLeft', { count: daysLeft });
}

/** Something the person can still pay to recover on this plan (ADR-056). */
function recoverableCount(sub: ActiveSubscription): number {
  return (sub.recovery?.recoverable_classes ?? 0) + (sub.recovery?.unused_credits ?? 0);
}

function hasRecoverableClasses(sub: ActiveSubscription): boolean {
  return recoverableCount(sub) > 0;
}

export function ActiveSubscriptionWidget() {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const navigate = useNavigate();
  const { subscriptions, summary, isLoadingSubscriptions: isLoading, reFetchSubscriptions } = useStudentSession();
  const [freezeTarget, setFreezeTarget] = useState<ActiveSubscription | null>(null);
  const [freezeMode, setFreezeMode] = useState<FreezeDialogMode>('freeze');
  const currentSubscriptions = subscriptions.filter(
    sub => sub.status === 'active' || sub.status === 'pending_payment' || sub.status === 'frozen',
  );
  // Expired plans still inside the grace window stay visible so their classes can be recovered.
  const recoverableExpired = subscriptions.filter(
    sub => sub.status === 'expired' && sub.recovery?.plan_state === 'expired_in_grace' && hasRecoverableClasses(sub),
  );
  const hasUnlimitedClasses = currentSubscriptions.some(
    sub => sub.status === 'active' && sub.remaining_classes === null,
  );
  const nextBoundedExpiration = currentSubscriptions
    .filter(sub => sub.status === 'active' && sub.remaining_classes !== null)
    .map(sub => new Date(sub.expiration_date).getTime())
    .sort((a, b) => a - b)[0];

  // The dialog stays mounted across reloads, so its success screen survives the refetch after a save.
  const freezeDialog = (
    <FreezeSubscriptionDialog
      subscription={freezeTarget ? (subscriptions.find(sub => sub.id === freezeTarget.id) ?? freezeTarget) : null}
      mode={freezeMode}
      audience='student'
      onClose={() => setFreezeTarget(null)}
      onDone={() => void reFetchSubscriptions()}
    />
  );

  // A reload after a change keeps the cards on screen; the spinner is only for the first load.
  if (isLoading && subscriptions.length === 0) {
    return (
      <Container>
        <SpinnerLoader />
        {freezeDialog}
      </Container>
    );
  }

  if (currentSubscriptions.length === 0 && recoverableExpired.length === 0) {
    return (
      <>
        <SectionEmpty message={t('subscriptions:noSubscriptions')} label={t('subscriptions:noSubscriptionsDesc')} />
        {freezeDialog}
      </>
    );
  }

  const sorted = sortSubscriptions([...currentSubscriptions, ...recoverableExpired]);
  // An active plan that can't be frozen says why, from the limits stored at purchase.
  const freezeFooter = (sub: ActiveSubscription): string | null => {
    if (!sub.freeze_enabled_snapshot || (sub.freeze_limit_snapshot ?? 0) === 0 || sub.reactivated_at) {
      return t('subscriptions:freeze.notIncluded');
    }

    if ((sub.freezes_used ?? 0) >= (sub.freeze_limit_snapshot ?? 0)) return t('subscriptions:freeze.usedUp');

    return null;
  };

  return (
    <div className='space-y-6'>
      {/* Summary Section */}
      {currentSubscriptions.length > 0 && (
        <Card className='relative overflow-hidden border-secondary/50 shadow-sm'>
          <div className='absolute top-0 left-0 h-full w-2 bg-primary' />

          <CardHeader className='pb-4 pl-8'>
            <CardTitle>
              <span className='flex items-center text-xl'>
                <LuLayers className='mr-2 h-5 w-5 text-primary' />
                {t('subscriptions:summary')}
              </span>
            </CardTitle>
          </CardHeader>

          <CardContent className='pl-8'>
            <div className='grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4'>
              <div className='flex flex-col'>
                <div className='mb-2 flex items-center text-gray-500'>
                  <LuTicket className='mr-2 h-4 w-4' />
                  <span className='text-sm font-medium'>{t('subscriptions:totalRemaining')}</span>
                </div>

                <span className='text-3xl font-extrabold text-gray-900'>
                  {hasUnlimitedClasses ? t('subscriptions:unlimitedClasses') : summary?.total_remaining_classes}
                </span>
                {(summary?.frozen_count ?? 0) > 0 ? (
                  <span className='mt-1 text-sm text-gray-500'>
                    {t('subscriptions:freeze.frozenSummary', {
                      classes: t('subscriptions:freeze.frozenClassesCount', {
                        count: summary?.frozen_remaining_classes ?? 0,
                      }),
                      count: summary?.frozen_count ?? 0,
                    })}
                  </span>
                ) : null}
              </div>

              <div className='flex flex-col'>
                <div className='mb-2 flex items-center text-gray-500'>
                  <LuTicket className='mr-2 h-4 w-4' />
                  <span className='text-sm font-medium'>{t('subscriptions:totalBonusClasses')}</span>
                </div>

                <span className='text-3xl font-extrabold text-gray-900'>{summary?.total_bonus_classes ?? 0}</span>
              </div>

              <div className='flex flex-col'>
                <div className='mb-2 flex items-center text-gray-500'>
                  <LuActivity className='mr-2 h-4 w-4' />
                  <span className='text-sm font-medium'>{t('subscriptions:activePlans')}</span>
                </div>

                <span className='text-3xl font-extrabold text-gray-900'>{summary?.active_count}</span>
              </div>

              <div className='flex flex-col'>
                <div className='mb-2 flex items-center text-gray-500'>
                  <LuCalendarDays className='mr-2 h-4 w-4' />
                  <span className='text-sm font-medium'>{t('subscriptions:nextExpiration')}</span>
                </div>

                <span className='text-xl font-bold text-gray-900'>
                  {nextBoundedExpiration !== undefined
                    ? format(new Date(nextBoundedExpiration), 'MMM d, yyyy', { locale })
                    : hasUnlimitedClasses
                      ? t('subscriptions:noExpiration')
                      : summary?.next_expiration
                        ? format(new Date(summary.next_expiration), 'MMM d, yyyy', { locale })
                        : '—'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Individual Subscription Cards */}
      <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
        {sorted.map(sub => {
          const expDate = new Date(sub.expiration_date);
          const daysLeft = colombiaCalendarDaysUntil(expDate);
          const totalClasses = sub.class_count_snapshot;
          const isUnlimited = sub.remaining_classes === null;
          // Credits recovered by paying are classes the person can book, on top of the plan's own counter.
          const recovered = sub.recovered_classes_remaining ?? 0;
          const remaining = (sub.remaining_classes ?? 0) + recovered;
          const percentage =
            !isUnlimited && totalClasses !== null && totalClasses > 0
              ? Math.min((remaining / totalClasses) * 100, 100)
              : isUnlimited
                ? 100
                : 0;
          const isFutureStart = isFuture(new Date(sub.start_date));

          return (
            <Card key={sub.id} className='relative overflow-hidden border-accent shadow-sm'>
              <CardHeader>
                <CardTitle className='text-lg'>{resolvePlanDisplayName(sub.plan_name_snapshot, t)}</CardTitle>

                <CardDescription className='mt-1'>
                  {sub.class_count_snapshot === null
                    ? t('subscriptions:unlimitedClasses')
                    : `${sub.class_count_snapshot} ${t('subscriptions:classesPackage')}`}
                </CardDescription>
              </CardHeader>

              <CardContent className='space-y-4'>
                <div className='flex flex-wrap gap-2'>
                  {isFutureStart && (
                    <Badge variant='outline' className='border-blue-200 bg-blue-50 text-blue-700'>
                      <LuClock className='mr-1 h-3 w-3' />
                      {t('subscriptions:startsOn', {
                        date: format(new Date(sub.start_date), 'MMM d', { locale }),
                      })}
                    </Badge>
                  )}

                  {sub.status === 'frozen' ? (
                    <Badge variant='outlineInfo'>{t('subscriptions:freeze.badge')}</Badge>
                  ) : (
                    <Badge variant={statusBadgeVariant(sub.status)}>
                      {sub.status === 'pending_payment'
                        ? t('subscriptions:pendingPayment')
                        : sub.status === 'expired'
                          ? t('recovery:subscription.expired')
                          : sub.status}
                    </Badge>
                  )}
                  {sub.reactivated_at ? (
                    <Badge variant='outlineActive'>{t('recovery:subscription.reactivated')}</Badge>
                  ) : null}
                  {sub.status === 'active' && sub.scheduled_freeze ? (
                    <Badge variant='outlineInfo'>{t('subscriptions:freeze.badgeScheduled')}</Badge>
                  ) : null}
                </div>

                <div className='grid grid-cols-2 gap-4'>
                  <div className='flex flex-col'>
                    <span className='mb-1 text-sm text-gray-500'>
                      {sub.status === 'frozen'
                        ? t('subscriptions:freeze.frozenClasses')
                        : t('subscriptions:classesRemaining')}
                    </span>

                    <span className='text-2xl font-bold text-gray-900'>
                      {isUnlimited ? t('subscriptions:unlimitedClasses') : remaining}
                    </span>

                    {recovered > 0 ? (
                      <span className='mt-1 text-sm text-gray-500'>
                        {t('recovery:subscription.includesRecovered', { count: recovered })}
                      </span>
                    ) : null}

                    <div className='mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-100'>
                      <div
                        className={`h-full rounded-full ${
                          !isUnlimited && remaining <= 1 ? 'bg-alert-500' : 'bg-primary'
                        }`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>

                  <div className='flex flex-col'>
                    <span className='mb-1 text-sm text-gray-500'>
                      {sub.status === 'frozen' ? t('subscriptions:freeze.returnLabel') : t('subscriptions:expires')}
                    </span>

                    {sub.status === 'frozen' ? (
                      <>
                        <span className='text-lg font-bold text-gray-900'>
                          {sub.frozen_until ? formatFreezeCardDay(sub.frozen_until, locale) : '—'}
                        </span>
                        {sub.frozen_until ? (
                          <p className='mt-1 text-sm font-medium text-gray-500'>
                            {t('subscriptions:freeze.returnsIn', {
                              count: Math.max(freezeDaysBetween(toColombiaDateKey(new Date()), sub.frozen_until), 1),
                            })}
                          </p>
                        ) : null}
                      </>
                    ) : isUnlimited ? (
                      <span className='text-lg font-bold text-gray-900'>{t('subscriptions:noExpiration')}</span>
                    ) : (
                      <>
                        <span className='text-lg font-bold text-gray-900'>
                          {format(expDate, 'MMM d, yyyy', { locale })}
                        </span>

                        <p className={`mt-1 text-sm font-medium ${daysLeft <= 3 ? 'text-alert-500' : 'text-gray-500'}`}>
                          {expirationLabel(daysLeft, t)}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {sub.status === 'frozen' ? (
                  <div className='grid gap-2 text-sm'>
                    {sub.frozen_started_at ? (
                      <div className='flex flex-wrap justify-between gap-2'>
                        <span className='text-gray-500'>{t('subscriptions:freeze.frozenSince')}</span>
                        <span className='font-semibold'>{formatFreezeCardDay(sub.frozen_started_at, locale)}</span>
                      </div>
                    ) : null}
                    {frozenPlanExpectedExpiration(sub) ? (
                      <div className='flex flex-wrap justify-between gap-2'>
                        <span className='text-gray-500'>{t('subscriptions:freeze.estimatedExpiration')}</span>
                        <span className='font-semibold'>
                          {formatFreezeCardDay(frozenPlanExpectedExpiration(sub) ?? '', locale)}
                        </span>
                      </div>
                    ) : null}
                    <p className='m-0 rounded-md border border-info/35 bg-info/5 px-3 py-2 text-foreground'>
                      {t('subscriptions:freeze.frozenMessage')}
                    </p>
                  </div>
                ) : null}

                {sub.status === 'active' && sub.scheduled_freeze ? (
                  <div className='grid gap-2 border-t border-border pt-4'>
                    <p className='m-0 rounded-md border border-info/35 bg-info/5 px-3 py-2 text-sm text-foreground'>
                      <strong>{t('subscriptions:freeze.scheduledLead')}</strong>{' '}
                      {t('subscriptions:freeze.scheduledLine', {
                        from: formatFreezeShortDate(sub.scheduled_freeze.start_date, locale),
                        to: formatFreezeShortDate(sub.scheduled_freeze.last_day, locale),
                        back: formatFreezeShortDate(sub.scheduled_freeze.return_date, locale),
                      })}
                    </p>
                    <Button
                      color='primary'
                      variant='outlined'
                      size='small'
                      type='button'
                      onClick={() => {
                        setFreezeMode('scheduled');
                        setFreezeTarget(sub);
                      }}
                    >
                      {t('subscriptions:freeze.viewScheduled')}
                    </Button>
                  </div>
                ) : null}

                {(sub.bonus_classes_remaining ?? 0) > 0 && (
                  <div className='rounded-md border border-primary/20 bg-primary/5 px-3 py-2 text-sm'>
                    <p className='font-medium text-primary'>
                      {t('subscriptions:bonusClassesRemaining')}: {sub.bonus_classes_remaining}
                    </p>
                    {sub.bonus_expires_at && (
                      <p className='mt-1 text-gray-600'>
                        {t('subscriptions:bonusExpires')}:{' '}
                        {format(new Date(sub.bonus_expires_at), 'MMM d, yyyy', { locale })}
                      </p>
                    )}
                  </div>
                )}

                {sub.status === 'active' &&
                !sub.scheduled_freeze &&
                !sub.can_freeze &&
                !isFutureStart &&
                remaining > 0 ? (
                  freezeFooter(sub) ? (
                    <p className='m-0 border-t border-border pt-4 text-sm text-gray-600'>{freezeFooter(sub)}</p>
                  ) : null
                ) : null}

                {(sub.can_freeze && !sub.scheduled_freeze) || sub.can_unfreeze ? (
                  <div className='grid gap-2 border-t border-border pt-4'>
                    {sub.can_freeze ? (
                      <p className='m-0 text-sm text-gray-600'>
                        {t('subscriptions:freeze.available', {
                          count: Math.max((sub.freeze_limit_snapshot ?? 0) - (sub.freezes_used ?? 0), 0),
                          days: sub.freeze_days_max_snapshot ?? 0,
                        })}
                      </p>
                    ) : null}
                    <Button
                      color='primary'
                      variant='outlined'
                      size='small'
                      type='button'
                      onClick={() => {
                        setFreezeMode(sub.can_unfreeze ? 'unfreeze' : 'freeze');
                        setFreezeTarget(sub);
                      }}
                    >
                      {sub.can_unfreeze ? t('subscriptions:freeze.unfreezeAction') : t('subscriptions:freeze.action')}
                    </Button>
                  </div>
                ) : null}

                {hasRecoverableClasses(sub) && (
                  <div className='grid gap-2 border-t border-border pt-4'>
                    <p className='m-0 text-sm text-gray-600'>
                      {sub.recovery?.plan_state === 'expired_in_grace' && sub.recovery.grace_deadline
                        ? t('recovery:subscription.recoverableUntil', {
                            count: recoverableCount(sub),
                            // A date-only string: parse it as a local day, not as UTC midnight.
                            date: format(parseISO(sub.recovery.grace_deadline), 'MMM d, yyyy', { locale }),
                          })
                        : t('recovery:subscription.recoverable', { count: recoverableCount(sub) })}
                    </p>
                    <Button
                      color='primary'
                      variant='solid'
                      size='small'
                      type='button'
                      onClick={() => navigate(PageURLS.profile.recoverClasses, { viewTransition: true })}
                    >
                      {t('recovery:subscription.recoverAction')}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
      {freezeDialog}
    </div>
  );
}
