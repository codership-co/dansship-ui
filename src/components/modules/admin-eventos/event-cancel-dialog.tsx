import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { ChoiceCard } from './choice-card';
import { ADMIN_FIELDS } from './event-admin-styles';
import { SummaryRows } from './summary-rows';

import { SpinnerLoader } from '@components/loaders';
import { EventNote } from '@components/modules/eventos';
import {
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Textarea,
} from '@components/ui';
import {
  DansshipAPI,
  participationErrorMessage,
  toNumber,
  type EventAdmin,
  type EventCancellationCause,
  type EventCancelPreview,
  type EventPaymentTotals,
} from '@core/api';
import { cn, formatPrice } from '@helpers';
import { usePromise } from '@hooks';

import type { Translate } from '@core/translate.types';

const COPY = 'eventos:lifecycle.cancel';

function summaryRows(preview: EventCancelPreview, t: Translate): Array<{ label: string; value: string }> {
  const totals = (item: EventPaymentTotals) =>
    t(`${COPY}.totals`, { count: item.count, amount: formatPrice(toNumber(item.amount), 'COP') });

  if (preview.asks_cause) {
    return [
      ...(preview.booked_by.length > 0 ? [{ label: t(`${COPY}.bookedBy`), value: preview.booked_by.join(', ') }] : []),
      { label: t(`${COPY}.approved`), value: totals(preview.approved) },
      { label: t(`${COPY}.unpaid`), value: formatPrice(toNumber(preview.unpaid_balance), 'COP') },
      ...(preview.in_review.count > 0 ? [{ label: t(`${COPY}.inReview`), value: totals(preview.in_review) }] : []),
    ];
  }

  return [
    { label: t(`${COPY}.people`), value: String(preview.people) },
    { label: t(`${COPY}.approved`), value: totals(preview.approved) },
    { label: t(`${COPY}.inReview`), value: totals(preview.in_review) },
    { label: t(`${COPY}.withoutProof`), value: totals(preview.without_proof) },
  ];
}

interface EventCancelDialogProps {
  event: EventAdmin;
  onClose: () => void;
  onCancelled: (event: EventAdmin) => void;
}

/**
 * Cancels an event (ADR-070): shows who is enrolled and what was paid, asks for an internal reason and,
 * in a private event, who caused it. It cannot be undone.
 */
export function EventCancelDialog({ event, onClose, onCancelled }: EventCancelDialogProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [cause, setCause] = useState<EventCancellationCause | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const { response, isLoading } = usePromise(() => DansshipAPI.eventosAdmin.getCancelPreview(event.id), true, [
    event.id,
  ]);
  const preview = response?.ok ? response.data : null;
  const blocked = preview && !preview.can_cancel;
  const paid = toNumber(preview?.approved.amount ?? 0);
  const amount = formatPrice(paid, 'COP');
  const nobody =
    preview !== null &&
    preview.people === 0 &&
    preview.approved.count + preview.in_review.count + preview.without_proof.count === 0;
  const ready = accepted && reason.trim() !== '' && (!preview?.asks_cause || cause !== null);

  const confirm = async () => {
    if (!preview || !ready) return;

    setBusy(true);
    try {
      const { ok, data, error } = await DansshipAPI.eventosAdmin.cancelEvent(event.id, {
        reason: reason.trim(),
        message: message.trim() || null,
        ...(preview.asks_cause ? { cause } : {}),
      });

      if (!ok || !data) {
        toast.error(participationErrorMessage(error, t, `${COPY}.failed`));

        return;
      }

      toast.success(t(nobody ? `${COPY}.doneQuiet` : `${COPY}.done`));
      onCancelled(data);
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
      <DialogContent className={cn('max-h-[90vh] overflow-y-auto sm:max-w-lg', ADMIN_FIELDS)}>
        <DialogHeader>
          <DialogTitle>{t(`${COPY}.title`, { name: event.name })}</DialogTitle>
          <DialogDescription>{t(`${COPY}.hint`)}</DialogDescription>
        </DialogHeader>
        {isLoading || response === null ? (
          <SpinnerLoader />
        ) : !preview ? (
          <p className='m-0 text-sm text-muted-foreground'>{t(`${COPY}.loadFailed`)}</p>
        ) : blocked ? (
          <EventNote tone='warning'>
            {t(`errors:codes.${preview.blocked_by ?? ''}`, { defaultValue: t(`${COPY}.failed`) })}
          </EventNote>
        ) : (
          <>
            {nobody ? <EventNote>{t(`${COPY}.nothing`)}</EventNote> : <SummaryRows rows={summaryRows(preview, t)} />}
            {preview.asks_cause ? (
              <div className='grid gap-2'>
                <p className='m-0 text-sm font-medium'>{t(`${COPY}.causeTitle`)} *</p>
                <div role='radiogroup' aria-label={t(`${COPY}.causeTitle`)} className='grid gap-2'>
                  <ChoiceCard
                    name='cancel_cause'
                    title={t(`${COPY}.causeAcademy`)}
                    hint={t(`${COPY}.causeAcademyHint`)}
                    checked={cause === 'academy'}
                    onSelect={() => setCause('academy')}
                  />
                  <ChoiceCard
                    name='cancel_cause'
                    title={t(`${COPY}.causeCustomer`)}
                    hint={t(`${COPY}.causeCustomerHint`)}
                    checked={cause === 'customer'}
                    onSelect={() => setCause('customer')}
                  />
                </div>
              </div>
            ) : null}
            <div className='grid gap-2'>
              <Label htmlFor='cancel-reason'>{t(`${COPY}.reason`)} *</Label>
              <Textarea
                id='cancel-reason'
                required
                maxLength={1000}
                value={reason}
                placeholder={t(`${COPY}.reasonPlaceholder`)}
                onChange={change => setReason(change.target.value)}
              />
            </div>
            <div className='grid gap-2'>
              <Label htmlFor='cancel-message'>
                {t(`${COPY}.message`)} {t(`${COPY}.optional`)}
              </Label>
              <Textarea
                id='cancel-message'
                maxLength={1000}
                value={message}
                placeholder={t(`${COPY}.messagePlaceholder`)}
                onChange={change => setMessage(change.target.value)}
              />
            </div>
            {paid > 0 && cause === 'academy' ? <EventNote>{t(`${COPY}.academyNotice`, { amount })}</EventNote> : null}
            {paid > 0 && cause === 'customer' ? (
              <EventNote tone='warning'>
                {t(toNumber(preview.unpaid_balance) > 0 ? `${COPY}.depositNotice` : `${COPY}.customerNotice`, {
                  amount,
                })}
              </EventNote>
            ) : null}
            <label className='flex cursor-pointer items-center gap-2 text-sm font-medium'>
              <Checkbox checked={accepted} onCheckedChange={value => setAccepted(value === true)} />
              {t(`${COPY}.ack`)}
            </label>
          </>
        )}
        <DialogFooter>
          <Button type='button' variant='outlined' color='primary' disabled={busy} onClick={onClose}>
            {t(`${COPY}.back`)}
          </Button>
          {preview && !blocked ? (
            <Button
              type='button'
              variant='solid'
              color='alert'
              disabled={!ready || busy}
              isLoading={busy}
              onClick={() => void confirm()}
            >
              {t(`${COPY}.button`)}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
