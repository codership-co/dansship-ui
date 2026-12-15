import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuGift } from 'react-icons/lu';

import { cn } from '@helpers';

const CARD_LOGO = '/assets/images/gift-cards/logo.png';
const INK = '#582f59';
// Same proportions as the card the API draws (1122 × 1402).
const CARD_RATIO = 'aspect-[1122/1402]';
const CARD_FACE =
  'absolute inset-0 overflow-hidden rounded-[2.2cqw] shadow-[0_18px_40px_-12px_rgba(73,21,50,.35)] [backface-visibility:hidden] [-webkit-backface-visibility:hidden]';

interface GiftCardInteractiveProps {
  /** Front image drawn by the API (`GiftsAPI.cardImageUrl`). */
  imageUrl: string;
  recipientName: string;
  /** «De» line: the sender's name, or the anonymous label. */
  senderLabel: string;
  message?: string | null;
  /** Start already open (no envelope), e.g. after claiming. */
  startOpen?: boolean;
  onOpened?: () => void;
  className?: string;
}

/**
 * Gift card the recipient opens (ADR-074): an envelope, then the card front (the
 * same image as the printed card and the email), then a flip to the personal
 * message. With reduced motion there is no animation.
 */
export function GiftCardInteractive({
  imageUrl,
  recipientName,
  senderLabel,
  message,
  startOpen = false,
  onOpened,
  className,
}: GiftCardInteractiveProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(startOpen);
  const [justOpened, setJustOpened] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const personalMessage = message?.trim();

  const open = () => {
    setIsOpen(true);
    setJustOpened(true);
    onOpened?.();
  };

  return (
    <div className={cn('@container w-full max-w-105 mx-auto', className)} style={{ color: INK }}>
      {!isOpen ? (
        <button
          type='button'
          onClick={open}
          aria-label={t('gifts:card.openAria')}
          className={cn(
            'relative block w-full cursor-pointer overflow-hidden rounded-[2.2cqw] border-0 bg-[#f1ddcd] p-0',
            'shadow-[0_18px_40px_-12px_rgba(73,21,50,.35)] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-primary',
            CARD_RATIO,
          )}
        >
          <span
            className='absolute inset-x-0 bottom-0 h-[58%] bg-[#e9cdbd]'
            style={{ clipPath: 'polygon(0 100%, 0 22%, 50% 0, 100% 22%, 100% 100%)' }}
          />
          <span
            className='absolute inset-x-0 top-0 h-[52%] bg-[#cfb0d1]'
            style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }}
          />
          <span className='absolute left-1/2 top-[44%] -ml-[11cqw] grid size-[22cqw] place-items-center rounded-full bg-[#f0abc1] shadow-[0_6px_16px_rgba(73,21,50,.25)] motion-safe:animate-[gift-seal-pulse_2.4s_ease-in-out_infinite]'>
            <LuGift className='size-[46%] text-[#561b42]' aria-hidden />
          </span>
          <span className='absolute inset-x-[8%] bottom-[9%] flex flex-col items-center gap-[2cqw] text-center'>
            <span className='font-main text-[7cqw] font-bold leading-[1.05]'>
              {t('gifts:card.envelopeTo', { name: recipientName })}
            </span>
            <span className='font-title text-[4.2cqw] leading-[1.3] text-[#6b2f57]'>
              {t('gifts:card.envelopeHint')}
            </span>
          </span>
        </button>
      ) : (
        <>
          <div
            className={cn(justOpened && 'motion-safe:animate-[gift-card-rise_.8s_cubic-bezier(.2,.7,.2,1)_both]')}
            style={{ perspective: '1800px' }}
          >
            <div
              className={cn(
                'relative w-full [transform-style:preserve-3d] motion-safe:transition-transform motion-safe:duration-900 motion-safe:ease-[cubic-bezier(.2,.7,.2,1)]',
                CARD_RATIO,
                isFlipped && '[transform:rotateY(180deg)]',
              )}
            >
              <div className={CARD_FACE} aria-hidden={isFlipped}>
                <img
                  src={imageUrl}
                  alt={t('gifts:card.frontAlt', { name: recipientName, sender: senderLabel })}
                  className='size-full object-cover'
                />
              </div>

              {personalMessage ? (
                <div className={cn(CARD_FACE, 'bg-[#f6decb] [transform:rotateY(180deg)]')} aria-hidden={!isFlipped}>
                  <div className='absolute -inset-x-[12%] -bottom-[6%] h-[24%] rounded-t-[50%] bg-[#cfb0d1]' />
                  <div className='absolute -right-[8%] -bottom-[10%] h-[22%] w-[42%] rounded-t-[50%] bg-[#f0abc1]' />
                  <img src={CARD_LOGO} alt='' className='absolute left-[30%] top-[6%] h-auto w-[40%] opacity-90' />
                  <div className='absolute inset-x-[10%] top-[17%] bottom-[24%] flex flex-col justify-center gap-[4cqw] font-title'>
                    <span className='text-[3.6cqw] font-semibold tracking-wide text-[#8a4f74]'>
                      {t('gifts:card.messageTitle')}
                    </span>
                    <p className='m-0 text-[6.4cqw] leading-[1.3] wrap-anywhere'>“{personalMessage}”</p>
                    <span className='text-[4.6cqw] font-bold'>— {senderLabel}</span>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {personalMessage ? (
            <div className='mt-4 flex justify-center'>
              <Button
                type='button'
                variant='text'
                color='primary'
                size='small'
                onClick={() => setIsFlipped(!isFlipped)}
              >
                {isFlipped ? t('gifts:card.showFront') : t('gifts:card.showMessage')}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
