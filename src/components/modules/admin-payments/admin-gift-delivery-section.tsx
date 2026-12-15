import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { formatSendHour, formatSendMoment, giftErrorMessage, giftSendState } from '@components/modules/gifts';
import { Badge, Input, Label } from '@components/ui';
import { AdminGiftDelivery, DansshipAPI } from '@core/api';
import { colombiaToday, formatCalendarDay, formatDate, toCalendarDay } from '@helpers';
import { useCallablePromise } from '@hooks';

interface AdminGiftDeliverySectionProps {
  paymentIntentId: string;
  gift: AdminGiftDelivery;
  /** The payment still waits for review. */
  isPendingReview: boolean;
  onChanged: (gift: AdminGiftDelivery) => void;
}

/**
 * «Envío del regalo» in the payment review (ADR-074): when the gift email goes
 * out and to whom. The date and recipient email change only while it has not.
 */
export function AdminGiftDeliverySection({
  paymentIntentId,
  gift,
  isPendingReview,
  onChanged,
}: AdminGiftDeliverySectionProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [isEditing, setIsEditing] = useState(false);
  const [sendDate, setSendDate] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { call: saveDelivery, isLoading: isSaving } = useCallablePromise((send_date: string, recipient_email: string) =>
    DansshipAPI.paymentsAdmin.updateGiftDelivery(paymentIntentId, { send_date, recipient_email }),
  );

  const today = toCalendarDay(colombiaToday());
  const sendState = giftSendState(gift, today);
  const when = {
    sent: gift.claim_email_sent_at ? formatDate(gift.claim_email_sent_at, lang) : t('payments:admin.gift.sentEarlier'),
    cancelled: t('payments:admin.gift.cancelled'),
    scheduled: formatSendMoment(gift.scheduled_send_date ?? today, gift.send_hour, lang),
    onApproval: t('payments:admin.gift.onApproval'),
    soon: t('payments:admin.gift.soon'),
  }[sendState];

  const startEdit = () => {
    setSendDate(gift.scheduled_send_date && gift.scheduled_send_date > today ? gift.scheduled_send_date : today);
    setRecipientEmail(gift.recipient_email);
    setError(null);
    setIsEditing(true);
  };

  const save = async () => {
    if (!sendDate || sendDate < today || sendDate > gift.max_send_date) {
      setError(t('gifts:sendDate.pickInRange'));

      return;
    }

    const { data, ok, error: saveError } = await saveDelivery(sendDate, recipientEmail.trim());

    if (!ok) {
      setError(giftErrorMessage(saveError, t, 'payments:admin.gift.saveFailed'));

      return;
    }

    toast.success(t('payments:admin.gift.saved'));
    setIsEditing(false);
    onChanged(data);
  };

  return (
    <div className='flex flex-col gap-2.5 rounded-md border border-gray-200 bg-white p-3 text-sm text-gray-700'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <p className='m-0 font-semibold text-gray-900'>{t('payments:admin.gift.title')}</p>
        {gift.can_change_delivery && !isEditing ? (
          <Button color='primary' variant='text' size='small' onClick={startEdit}>
            {t('payments:admin.gift.change')}
          </Button>
        ) : null}
      </div>

      {isEditing ? (
        <div className='flex flex-col gap-2.5'>
          <div className='grid gap-1'>
            <Label htmlFor='gift_send_date'>{t('gifts:sendDate.label')}</Label>
            <Input
              id='gift_send_date'
              type='date'
              min={today}
              max={gift.max_send_date}
              value={sendDate}
              onChange={event => setSendDate(event.target.value)}
            />
            <span className='text-xs text-muted-foreground'>
              {t('payments:admin.gift.dateHelp', {
                date: formatCalendarDay(gift.max_send_date, lang),
                hour: formatSendHour(gift.send_hour, lang),
              })}
            </span>
          </div>
          <div className='grid gap-1'>
            <Label htmlFor='gift_recipient_email'>{t('payments:admin.gift.recipientEmail')}</Label>
            <Input
              id='gift_recipient_email'
              type='email'
              value={recipientEmail}
              onChange={event => setRecipientEmail(event.target.value)}
            />
            <span className='text-xs text-muted-foreground'>{t('payments:admin.gift.emailHelp')}</span>
          </div>
          {error ? (
            <span role='alert' className='text-[13px] text-alert-600'>
              {error}
            </span>
          ) : null}
          <div className='flex flex-wrap justify-end gap-2'>
            <Button
              color='primary'
              variant='outlined'
              size='small'
              disabled={isSaving}
              onClick={() => setIsEditing(false)}
            >
              {t('common:cancel')}
            </Button>
            <Button color='primary' variant='solid' size='small' disabled={isSaving} onClick={() => void save()}>
              {isSaving ? t('common:saving') : t('common:save')}
            </Button>
          </div>
        </div>
      ) : (
        <div className='flex flex-col gap-1'>
          <p className='m-0'>
            <span className='font-medium'>{t('payments:admin.gift.to')}:</span> {gift.recipient_name} ·{' '}
            {gift.recipient_email}
          </p>
          <p className='m-0 flex flex-wrap items-center gap-2'>
            <span className='font-medium'>{t('payments:admin.gift.sendDate')}:</span> {when}
            {sendState === 'cancelled' ? null : (
              <Badge variant={sendState === 'sent' ? 'outlineNeutral' : 'outlineTertiary'} size='small'>
                {sendState === 'sent' ? t('payments:admin.gift.sent') : t('payments:admin.gift.scheduled')}
              </Badge>
            )}
          </p>
          {sendState === 'sent' ? (
            <span className='text-xs text-muted-foreground'>{t('payments:admin.gift.locked')}</span>
          ) : isPendingReview && sendState === 'scheduled' ? (
            // Only a chosen day can be «el día elegido»; without one it goes out on approval.
            <span className='text-xs text-muted-foreground'>{t('payments:admin.gift.onApprovalNote')}</span>
          ) : null}
        </div>
      )}
    </div>
  );
}
