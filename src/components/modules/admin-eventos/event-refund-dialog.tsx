import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { ChoiceCard } from './choice-card';
import { SummaryRows } from './summary-rows';

import {
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@components/ui';
import { useOrPermissions } from '@contexts';
import {
  DansshipAPI,
  participationErrorMessage,
  toNumber,
  type EventRefundMethod,
  type EventRefundRow,
} from '@core/api';
import { PERMISSION } from '@core/permissions';
import { formatPrice } from '@helpers';

const COPY = 'eventos:lifecycle.refunds';

interface EventRefundDialogProps {
  row: EventRefundRow;
  onClose: () => void;
  onRefunded: () => void;
}

/** Returns the full amount of one person: to their wallet (final, if they accept) or outside the platform. */
export function EventRefundDialog({ row, onClose, onRefunded }: EventRefundDialogProps) {
  const { t } = useTranslation();
  const mayUseWallet = useOrPermissions([PERMISSION.EVENT_CANCEL]);
  const wallet = row.wallet_available && mayUseWallet;
  const [method, setMethod] = useState<EventRefundMethod>(wallet ? 'wallet' : 'outside');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const money = (value: string | number) => formatPrice(toNumber(value), 'COP');
  const amount = money(row.total);
  const toWallet = method === 'wallet';
  const noWalletReason = row.wallet_available ? 'no_permission' : row.wallet_unavailable_reason;

  const confirm = async () => {
    setBusy(true);
    try {
      const { ok, error } = toWallet
        ? await DansshipAPI.participationAdmin.refundToWallet(row.signup_id)
        : await DansshipAPI.participationAdmin.setRefundedOutside(row.signup_id, true);

      if (!ok) {
        toast.error(participationErrorMessage(error, t, `${COPY}.failed`));

        return;
      }

      toast.success(t(toWallet ? `${COPY}.doneWallet` : `${COPY}.doneOutside`));
      onRefunded();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={open => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{t(`${COPY}.title`, { name: row.person_name })}</DialogTitle>
          <DialogDescription>{t(`${COPY}.hint`)}</DialogDescription>
        </DialogHeader>
        <SummaryRows
          rows={[
            { label: t(`${COPY}.paidCash`), value: money(row.cash_amount) },
            ...(toNumber(row.wallet_amount) > 0
              ? [{ label: t(`${COPY}.paidWallet`), value: money(row.wallet_amount) }]
              : []),
            { label: t(`${COPY}.totalDue`), value: amount },
          ]}
        />
        <div role='radiogroup' aria-label={t(`${COPY}.how`)} className='grid gap-2'>
          {wallet ? (
            <ChoiceCard
              name='refund_method'
              title={t(`${COPY}.toWallet`)}
              hint={t(`${COPY}.toWalletHint`, { amount })}
              checked={toWallet}
              onSelect={() => setMethod('wallet')}
            />
          ) : noWalletReason ? (
            <p className='m-0 text-sm text-muted-foreground'>{t(`${COPY}.noWallet.${noWalletReason}`)}</p>
          ) : null}
          <ChoiceCard
            name='refund_method'
            title={t(`${COPY}.outside`)}
            hint={t(`${COPY}.outsideHint`, { amount })}
            checked={!toWallet}
            onSelect={() => setMethod('outside')}
          />
        </div>
        {toWallet ? (
          <label className='flex cursor-pointer items-center gap-2 text-sm font-medium'>
            <Checkbox checked={accepted} onCheckedChange={value => setAccepted(value === true)} />
            {t(`${COPY}.accepted`)}
          </label>
        ) : null}
        <DialogFooter>
          <Button type='button' variant='outlined' color='primary' disabled={busy} onClick={onClose}>
            {t('eventos:lifecycle.cancel.back')}
          </Button>
          <Button
            type='button'
            variant='solid'
            color='primary'
            disabled={busy || (toWallet && !accepted)}
            isLoading={busy}
            onClick={() => void confirm()}
          >
            {t(toWallet ? `${COPY}.confirmWallet` : `${COPY}.confirmOutside`)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
