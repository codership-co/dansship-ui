import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuGift } from 'react-icons/lu';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import { formatSendMoment, giftSendState } from './gift-dates';

import { DansshipAPI, GiftListItem } from '@core/api';
import { PageURLS } from '@core/constants';
import { colombiaToday, toCalendarDay } from '@helpers';
import { usePromise } from '@hooks';

/**
 * «Tarjeta de regalo» on the payment result of a gift (ADR-074): when the email
 * goes out and the printable card, once the payment is approved.
 */
export function GiftPaymentResult({ paymentIntentId }: { paymentIntentId: string }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [isDownloading, setIsDownloading] = useState(false);
  const { response } = usePromise(() => DansshipAPI.gifts.listSent(), true, [paymentIntentId]);
  const gift = response?.ok ? response.data.find(item => item.payment_intent_id === paymentIntentId) : undefined;

  /*
   * Only the line for the current state is built: a gift with no chosen day has no
   * date to format (formatting it threw and broke the whole page).
   */
  function sendLine(item: GiftListItem): string {
    const name = item.recipient_name;

    switch (giftSendState(item, toCalendarDay(colombiaToday()))) {
      case 'sent':
        return t('gifts:result.sent', { name });
      case 'cancelled':
        return t('gifts:result.claimed', { name });
      case 'scheduled':
        return t('gifts:result.goesOutOn', {
          name,
          moment: formatSendMoment(item.scheduled_send_date ?? '', item.send_hour, i18n.language),
        });
      case 'onApproval':
        return t('gifts:result.goesOutOnApproval', { name });
      case 'soon':
        return t('gifts:result.goesOutSoon', { name });
    }
  }

  const when = gift ? sendLine(gift) : null;
  const isReady = Boolean(gift?.can_download_card);

  const download = async () => {
    if (!gift) return;

    setIsDownloading(true);

    try {
      await DansshipAPI.gifts.downloadCardPdf(gift.id);
    } catch {
      toast.error(t('gifts:list.downloadFailed'));
    } finally {
      setIsDownloading(false);
    }
  };

  // A payment rejected or expired leaves its gift out of the list: nothing to show.
  if (response?.ok && !gift) return null;

  return (
    <section className='flex flex-wrap items-center gap-5 rounded-2xl border border-[#f3e8ee] bg-white px-6 py-5'>
      <span className='grid size-14 shrink-0 place-items-center rounded-full bg-primary-100 text-primary'>
        <LuGift className='size-6.5' aria-hidden />
      </span>
      <div className='flex min-w-0 flex-[1_1_260px] flex-col gap-1'>
        <h4 className='m-0 text-lg font-semibold'>{t('gifts:result.title')}</h4>
        {when ? <p className='m-0 text-sm text-gray-700'>{when}</p> : null}
        <p className='m-0 text-sm text-muted-foreground'>
          {isReady ? t('gifts:result.ready') : t('gifts:result.pending')}
        </p>
      </div>
      <div className='flex flex-wrap gap-2'>
        {isReady ? (
          <Button color='primary' variant='solid' size='small' disabled={isDownloading} onClick={download}>
            {isDownloading ? t('gifts:list.downloading') : t('gifts:list.downloadCard')}
          </Button>
        ) : null}
        <Button
          color='primary'
          variant='outlined'
          size='small'
          onClick={() => navigate(PageURLS.profile.gifts, { viewTransition: true })}
        >
          {t('gifts:result.seeGifts')}
        </Button>
      </div>
    </section>
  );
}
