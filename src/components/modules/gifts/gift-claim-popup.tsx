import { ActionModal, Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { LuGift } from 'react-icons/lu';

import { giftSenderLabel } from './gift-copy';

import { formatDate } from '@helpers';

import type { GiftListItem } from '@core/api';

interface GiftClaimPopupProps {
  /** The gifts the person can claim now; at least one. */
  gifts: Array<GiftListItem>;
  isOpen: boolean;
  onOpenGifts: () => void;
  onClose: () => void;
}

const firstDeadline = (gifts: Array<GiftListItem>): string | null =>
  gifts
    .map(gift => gift.claim_deadline)
    .filter(deadline => deadline !== null)
    .sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;

/**
 * Tells a person on entering the app that a gift is waiting (ADR-074). It names the sender and the
 * deadline only: the plan and the message are discovered by opening the card.
 */
export function GiftClaimPopup({ gifts, isOpen, onOpenGifts, onClose }: GiftClaimPopupProps) {
  const { t, i18n } = useTranslation();
  const isSingle = gifts.length === 1;
  const deadline = firstDeadline(gifts);

  return (
    <ActionModal
      closeOnClickOutside={false}
      lineOnTop
      icon={LuGift}
      isOpen={isOpen}
      onClose={onClose}
      className='w-[min(calc(100vw-1.5rem),27.5rem)] max-w-[calc(100vw-1.5rem)] gap-5 px-6 pb-5 text-center'
    >
      <div className='grid gap-2'>
        <h2 className='m-0 font-title text-2xl font-bold text-balance text-primary'>
          {t('gifts:popup.title', { count: gifts.length })}
        </h2>
        <p className='m-0 text-base'>
          {isSingle ? t('gifts:popup.from', { name: giftSenderLabel(gifts[0], t) }) : t('gifts:popup.waiting')}
        </p>
        {deadline ? (
          <p className='m-0 text-sm text-balance text-gray-600'>
            {t(isSingle ? 'gifts:popup.deadline' : 'gifts:popup.firstDeadline', {
              date: formatDate(deadline, i18n.language),
            })}
          </p>
        ) : null}
      </div>
      <div className='grid gap-2'>
        <Button color='primary' variant='solid' className='min-h-11 w-full' onClick={onOpenGifts}>
          {t(isSingle ? 'gifts:popup.open' : 'gifts:popup.openMany')}
        </Button>
        <Button color='primary' variant='text' className='min-h-11 w-full' onClick={onClose}>
          {t('gifts:popup.later')}
        </Button>
      </div>
    </ActionModal>
  );
}
