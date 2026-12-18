import { format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@components/ui';
import {
  DansshipAPI,
  DansshipAPIError,
  type ActiveSubscription,
  type SubscriptionFreezePreview,
  type SubscriptionUnfreezePreview,
} from '@core/api';
import { PageURLS } from '@core/constants';
import { freezeBlockFromErrorCode, isAlreadyResumed } from '@helpers';
import { useDateLocale } from '@hooks';

type FreezeDialogMode = 'freeze' | 'unfreeze';

interface FreezeSubscriptionDialogProps {
  subscription: ActiveSubscription | null;
  mode: FreezeDialogMode;
  audience: 'student' | 'admin';
  onClose: () => void;
  onDone: () => void;
}

function formatMoment(value: string | null | undefined, locale: ReturnType<typeof useDateLocale>, withTime: boolean) {
  if (!value) return '—';

  return format(parseISO(value), withTime ? 'd MMM yyyy, h:mm a' : 'd MMM yyyy', { locale });
}

export function FreezeSubscriptionDialog({
  subscription,
  mode,
  audience,
  onClose,
  onDone,
}: FreezeSubscriptionDialogProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const navigate = useNavigate();
  const open = subscription !== null;
  const daysMax = subscription?.freeze_days_max_snapshot ?? 1;
  const [days, setDays] = useState(String(Math.min(10, Math.max(daysMax, 1))));
  const [preview, setPreview] = useState<SubscriptionFreezePreview | null>(null);
  const [resume, setResume] = useState<SubscriptionUnfreezePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!subscription) return;

    setDays(String(Math.min(10, Math.max(subscription.freeze_days_max_snapshot ?? 1, 1))));
    setPreview(null);
    setResume(null);
    setError(null);
  }, [subscription]);

  useEffect(() => {
    if (!subscription || mode !== 'freeze') return;

    const parsed = Number(days);

    if (!Number.isInteger(parsed) || parsed < 1) return;

    let cancelled = false;
    const load = audience === 'admin' ? DansshipAPI.subscriptionsAdmin : DansshipAPI.subscriptions;

    void load.previewFreeze(subscription.id, parsed).then(result => {
      if (cancelled) return;

      if (!result.ok || !result.data) {
        setPreview(null);
        setError(t('subscriptions:freeze.previewFailed'));

        return;
      }

      setError(null);
      setPreview(result.data);
    });

    return () => {
      cancelled = true;
    };
  }, [audience, days, mode, reloadKey, subscription, t]);

  useEffect(() => {
    if (!subscription || mode !== 'unfreeze') return;

    let cancelled = false;
    const load = audience === 'admin' ? DansshipAPI.subscriptionsAdmin : DansshipAPI.subscriptions;

    void load.previewUnfreeze(subscription.id).then(result => {
      if (cancelled) return;

      if (!result.ok || !result.data) {
        setError(t('subscriptions:freeze.previewFailed'));

        return;
      }

      setError(null);
      setResume(result.data);
    });

    return () => {
      cancelled = true;
    };
  }, [audience, mode, subscription, t]);

  const confirm = async () => {
    if (!subscription) return;

    setBusy(true);
    const api = audience === 'admin' ? DansshipAPI.subscriptionsAdmin : DansshipAPI.subscriptions;
    const result =
      mode === 'freeze' ? await api.freeze(subscription.id, Number(days)) : await api.unfreeze(subscription.id);

    setBusy(false);

    if (!result.ok) {
      const code = result.error instanceof DansshipAPIError ? result.error.body.error_code : null;
      const block = freezeBlockFromErrorCode(code);

      if (isAlreadyResumed(code)) {
        onDone();
        onClose();

        return;
      }

      if (block === 'bookings') {
        // A booking appeared after the preview: load it again to list it.
        setReloadKey(key => key + 1);

        return;
      }

      setError(block ? t(`subscriptions:freeze.block.${block}`) : t('subscriptions:freeze.failed'));

      return;
    }

    onDone();
    onClose();
  };

  const block = preview?.block;
  const canConfirm = mode === 'unfreeze' ? Boolean(resume) && !busy : Boolean(preview?.can_confirm) && !busy;

  return (
    <Dialog open={open} onOpenChange={next => !next && !busy && onClose()}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>
            {mode === 'freeze' ? t('subscriptions:freeze.title') : t('subscriptions:freeze.unfreezeTitle')}
          </DialogTitle>
          <DialogDescription>
            {mode === 'freeze' ? t('subscriptions:freeze.intro') : t('subscriptions:freeze.unfreezeIntro')}
          </DialogDescription>
        </DialogHeader>

        {subscription ? (
          <div className='grid gap-3 text-sm'>
            <p className='m-0 font-medium'>{subscription.plan_name_snapshot}</p>
            {mode === 'freeze' ? (
              <>
                <div className='grid gap-1.5'>
                  <Label htmlFor='freeze-days'>{t('subscriptions:freeze.days')}</Label>
                  <Input
                    id='freeze-days'
                    type='number'
                    min={1}
                    max={daysMax}
                    value={days}
                    disabled={busy}
                    onChange={event => setDays(event.target.value)}
                  />
                </div>
                <p className='m-0'>{t('subscriptions:freeze.startsNow')}</p>
                <p className='m-0'>
                  {t('subscriptions:freeze.returnAt', { date: formatMoment(preview?.return_at, locale, true) })}
                </p>
                <p className='m-0'>
                  {t('subscriptions:freeze.estimatedEnd', {
                    date: formatMoment(preview?.estimated_expiration, locale, false),
                  })}
                </p>
                <p className='m-0'>{t('subscriptions:freeze.usesChance')}</p>
                {block === 'bookings' && preview ? (
                  <div className='grid gap-2 rounded-md border border-alert-200 bg-alert-50 p-3'>
                    <p className='m-0 font-medium'>{t('subscriptions:freeze.bookingsTitle')}</p>
                    <ul className='m-0 grid gap-1 pl-4'>
                      {preview.bookings.map(booking => (
                        <li key={booking.booking_id}>
                          {booking.class_name} · {formatMoment(booking.starts_at, locale, true)}
                          {booking.for_someone_else ? ` · ${booking.attendee_name}` : ''}
                          {booking.loses_credit ? ` · ${t('subscriptions:freeze.losesCredit')}` : ''}
                        </li>
                      ))}
                    </ul>
                    {audience === 'student' ? (
                      <Button
                        color='primary'
                        variant='outlined'
                        size='small'
                        type='button'
                        onClick={() => navigate(PageURLS.profile.bookings)}
                      >
                        {t('subscriptions:freeze.goToBookings')}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
                {block && block !== 'bookings' ? (
                  <p className='m-0'>{t(`subscriptions:freeze.block.${block}`)}</p>
                ) : null}
              </>
            ) : (
              <>
                <p className='m-0'>
                  {t('subscriptions:freeze.recognizedDays', { count: resume?.recognized_days ?? 0 })}
                </p>
                <p className='m-0'>
                  {t('subscriptions:freeze.newExpiration', {
                    date: formatMoment(resume?.expiration_date, locale, false),
                  })}
                </p>
                {resume?.recognized_days === 0 ? <p className='m-0'>{t('subscriptions:freeze.sameDay')}</p> : null}
              </>
            )}
            {error ? <p className='m-0 text-alert-500'>{error}</p> : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button color='primary' variant='outlined' type='button' disabled={busy} onClick={onClose}>
            {mode === 'freeze' ? t('common:cancel') : t('subscriptions:freeze.keepFrozen')}
          </Button>
          <Button color='primary' variant='solid' type='button' disabled={!canConfirm} onClick={() => void confirm()}>
            {mode === 'freeze' ? t('subscriptions:freeze.confirm') : t('subscriptions:freeze.unfreezeAction')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
