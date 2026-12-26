import { Button } from 'polpo/components';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { rewardErrorText } from '../rewards';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@components/ui';
import { DANSSHIP_ERROR_CODE, DansshipAPI, type PointsAdjustmentPayload } from '@core/api';
import { useCallablePromise } from '@hooks';

/** Same limits as the API (`PointsAdjustmentCreate`). */
const MAX_POINTS = 100_000;
const REASON_LENGTH = { min: 3, max: 200 };

interface AdjustPointsDialogProps {
  userId: string;
  balance: number;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

/** «Ajustar puntos»: gives or takes points by hand, with a reason the person sees. */
export function AdjustPointsDialog({ userId, balance, open, onClose, onSaved }: AdjustPointsDialogProps) {
  const { t, i18n } = useTranslation();
  const [mode, setMode] = useState<'add' | 'subtract'>('add');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const { call: adjust, isLoading } = useCallablePromise((payload: PointsAdjustmentPayload) =>
    DansshipAPI.rewardsAdmin.adjustUserPoints(userId, payload),
  );
  /*
   * One id per adjustment, kept until the API confirms it: if an answer is lost,
   * saving the same one again never applies it twice.
   */
  const requestIds = useRef(new Map<string, string>());

  const count = /^\d+$/.test(amount.trim()) ? Number(amount) : 0;
  const points = mode === 'add' ? count : -count;
  const after = balance + points;
  const isValid =
    count >= 1 && count <= MAX_POINTS && after >= 0 && reason.trim().length >= REASON_LENGTH.min && !isLoading;

  const save = async () => {
    const key = `${userId}|${points}|${reason.trim()}`;
    const requestId = requestIds.current.get(key) ?? crypto.randomUUID();
    requestIds.current.set(key, requestId);
    const { ok, error } = await adjust({
      points,
      reason: reason.trim(),
      request_id: requestId,
    });

    if (!ok) {
      toast.error(
        error?.body?.error_code === DANSSHIP_ERROR_CODE.REWARDS_INSUFFICIENT_POINTS
          ? t('rewards:admin.user.adjust.tooMany')
          : rewardErrorText(i18n, error, 'rewards:admin.user.adjust.failed'),
      );

      return;
    }

    requestIds.current.delete(key);
    setMode('add');
    setAmount('');
    setReason('');
    toast.success(t('rewards:admin.user.adjust.saved'));
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={next => (next || isLoading ? undefined : onClose())}>
      <DialogContent aria-describedby={undefined} className='max-h-[95dvh] overflow-y-auto sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>{t('rewards:admin.user.adjust.action')}</DialogTitle>
        </DialogHeader>
        <form
          noValidate
          className='grid gap-4'
          onSubmit={event => {
            event.preventDefault();

            if (isValid) void save();
          }}
        >
          <p className='m-0 text-sm'>{t('rewards:admin.user.adjust.balance', { count: balance })}</p>
          <div className='grid gap-2'>
            <Label htmlFor='adjust-mode'>{t('rewards:admin.user.adjust.mode')}</Label>
            <Select value={mode} onValueChange={value => setMode(value as typeof mode)}>
              <SelectTrigger id='adjust-mode' className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='add'>{t('rewards:admin.user.adjust.add')}</SelectItem>
                <SelectItem value='subtract'>{t('rewards:admin.user.adjust.subtract')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className='grid gap-2'>
            <Label htmlFor='adjust-points'>{t('rewards:admin.user.adjust.points')}</Label>
            <Input
              id='adjust-points'
              type='number'
              min={1}
              max={MAX_POINTS}
              step={1}
              value={amount}
              onChange={event => setAmount(event.target.value)}
            />
          </div>
          <div className='grid gap-2'>
            <Label htmlFor='adjust-reason'>{t('rewards:admin.user.adjust.reason')}</Label>
            <Input
              id='adjust-reason'
              maxLength={REASON_LENGTH.max}
              aria-describedby='adjust-reason-hint'
              value={reason}
              onChange={event => setReason(event.target.value)}
            />
            <p id='adjust-reason-hint' className='m-0 text-sm text-muted-foreground'>
              {t('rewards:admin.user.adjust.reasonHint')}
            </p>
          </div>
          <p role='status' className='m-0 min-h-5 text-sm font-medium'>
            {count < 1
              ? null
              : after < 0
                ? t('rewards:admin.user.adjust.tooMany')
                : t('rewards:admin.user.adjust.after', { count: after })}
          </p>
          <div className='flex flex-wrap justify-end gap-2'>
            <Button type='button' color='primary' variant='outlined' disabled={isLoading} onClick={onClose}>
              {t('rewards:admin.back')}
            </Button>
            <Button type='submit' color='primary' variant='solid' disabled={!isValid}>
              {isLoading ? t('rewards:admin.processing') : t('rewards:admin.user.adjust.save')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
