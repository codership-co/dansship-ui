import { format } from 'date-fns';
import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { LuMail } from 'react-icons/lu';

import { giftSenderLabel } from './gift-copy';
import { formatSendMoment, giftSendState } from './gift-dates';

import { GiftListItem, GiftOrderStatus } from '@core/api';
import { cn, colombiaToday, formatDate, parseCalendarDay, toCalendarDay } from '@helpers';
import { useDateLocale } from '@hooks';

/** A gift whose email is still to go out: «Por enviar» (ADR-074). */
export function giftAwaitingSend(gift: GiftListItem): boolean {
  const state = giftSendState(gift, toCalendarDay(colombiaToday()));

  return state !== 'sent' && state !== 'cancelled';
}

/** Status shown on a gift (ADR-074): a paid gift whose email has not gone out is «Programado». */
export function giftStatusKey(gift: GiftListItem): string {
  if (gift.status === GiftOrderStatus.PENDING_CLAIM && !gift.email_sent) {
    return 'scheduled';
  }

  return gift.status;
}

const BADGE_TONE: Record<string, string> = {
  scheduled: 'bg-primary-100 text-primary',
  [GiftOrderStatus.PENDING_PAYMENT]: 'bg-amber-100 text-amber-800',
  [GiftOrderStatus.PENDING_CLAIM]: 'bg-primary-100 text-primary',
  [GiftOrderStatus.CLAIMED]: 'bg-primary text-primary-foreground',
  [GiftOrderStatus.EXPIRED]: 'bg-gray-100 text-gray-600',
};

/** The day on the card's date block: the send day, else when it went out, else the purchase. */
function cardDay(gift: GiftListItem): Date {
  return (
    parseCalendarDay(gift.scheduled_send_date) ??
    new Date(gift.claim_email_sent_at ?? gift.claimed_at ?? gift.created_at)
  );
}

function GiftDateBlock({ day, soft }: { day: Date; soft: boolean }) {
  const locale = useDateLocale();

  return (
    <div
      className={cn(
        'flex w-[52px] shrink-0 flex-col items-center gap-px rounded-[11px] py-2 text-center',
        soft ? 'bg-primary-100 text-primary' : 'bg-primary text-primary-foreground',
      )}
    >
      <span className='text-[9.5px] font-semibold tracking-[0.08em] uppercase opacity-75'>
        {format(day, 'EEE', { locale })}
      </span>
      <span className='font-title text-[19px] leading-none font-bold'>{format(day, 'd')}</span>
      <span className='text-[9.5px] font-medium uppercase opacity-75'>{format(day, 'MMM', { locale })}</span>
    </div>
  );
}

interface SentGiftCardProps {
  gift: GiftListItem;
  isDownloading?: boolean;
  onDownload: (gift: GiftListItem) => void;
  onChangeDate: (gift: GiftListItem) => void;
}

/** A gift the person sent: when its email goes out, the printable card and the date change. */
export function SentGiftCard({ gift, isDownloading = false, onDownload, onChangeDate }: SentGiftCardProps) {
  const { t, i18n } = useTranslation();
  const statusKey = giftStatusKey(gift);
  const lang = i18n.language;
  const sendState = giftSendState(gift, toCalendarDay(colombiaToday()));
  const isPending = giftAwaitingSend(gift);
  const sendLine = {
    sent: gift.claim_email_sent_at
      ? t('gifts:list.sentOn', { date: formatDate(gift.claim_email_sent_at, lang) })
      : t('gifts:list.sentAtApproval'),
    cancelled: t('gifts:list.claimedBeforeSend'),
    scheduled: gift.scheduled_send_date
      ? t('gifts:list.goesOutOn', { moment: formatSendMoment(gift.scheduled_send_date, gift.send_hour, lang) })
      : '',
    onApproval: t('gifts:list.goesOutOnApproval'),
    soon: t('gifts:list.goesOutSoon'),
  }[sendState];

  return (
    <article className='flex min-w-0 flex-wrap items-start gap-[13px] rounded-[14px] border border-primary-200 bg-white px-[13px] py-3'>
      <GiftDateBlock day={cardDay(gift)} soft={!isPending} />
      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        <div className='flex min-w-0 items-start justify-between gap-2'>
          <h4 className='m-0 min-w-0 font-title text-base leading-[1.15] font-semibold wrap-anywhere'>
            {gift.plan_name}
          </h4>
          <span
            className={cn(
              'shrink-0 rounded-full px-2.5 text-[11.5px] leading-[1.5] font-semibold',
              BADGE_TONE[statusKey],
            )}
          >
            {t(`gifts:status.${statusKey}`)}
          </span>
        </div>
        <p className='m-0 text-[12.5px] leading-[1.45] text-muted-foreground wrap-anywhere'>
          {t('gifts:list.to')} <strong className='font-semibold text-foreground'>{gift.recipient_name}</strong> ·{' '}
          {gift.recipient_email}
        </p>
        {isPending ? (
          <p className='mt-0.5 flex w-fit max-w-full items-center gap-1.5 rounded-[10px] bg-primary-100 px-2.5 py-1 text-[12.5px] leading-[1.35] font-semibold text-primary'>
            <LuMail className='size-[15px] shrink-0' aria-hidden />
            {sendLine}
          </p>
        ) : (
          <p className='m-0 text-[12.5px] leading-[1.45] text-muted-foreground'>{sendLine}</p>
        )}
        {gift.status === GiftOrderStatus.PENDING_CLAIM && gift.email_sent && gift.claim_deadline ? (
          <p className='m-0 text-[12.5px] leading-[1.45] text-muted-foreground'>
            {t('gifts:list.canClaimUntil', { date: formatDate(gift.claim_deadline, lang) })}
          </p>
        ) : null}
        {isPending && gift.message ? (
          <p className='m-0 mt-0.5 line-clamp-2 text-[13px] leading-[1.45] text-gray-600 italic'>«{gift.message}»</p>
        ) : null}
        {gift.status === GiftOrderStatus.PENDING_PAYMENT ? (
          <p className='m-0 text-[12.5px] leading-[1.45] text-muted-foreground'>{t('gifts:list.cardAfterPayment')}</p>
        ) : null}
      </div>
      {gift.can_download_card || gift.can_change_send_date ? (
        <div className='flex basis-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:pl-[65px] [&>button]:w-full sm:[&>button]:w-auto'>
          {gift.can_download_card ? (
            <Button
              type='button'
              color='primary'
              variant={isPending ? 'solid' : 'outlined'}
              size='small'
              disabled={isDownloading}
              onClick={() => onDownload(gift)}
            >
              {isDownloading ? t('gifts:list.downloading') : t('gifts:list.downloadCard')}
            </Button>
          ) : null}
          {gift.can_change_send_date ? (
            <Button type='button' color='primary' variant='outlined' size='small' onClick={() => onChangeDate(gift)}>
              {t('gifts:list.changeDate')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

interface ReceivedGiftCardProps {
  gift: GiftListItem;
  onOpen: (gift: GiftListItem) => void;
}

/** A gift waiting to be claimed: the highlighted card that opens the interactive card. */
export function ReceivedGiftHero({ gift, onOpen }: ReceivedGiftCardProps) {
  const { t, i18n } = useTranslation();
  const sender = giftSenderLabel(gift, t);
  const details = [
    gift.classes_included ? t('gifts:classesCount', { count: gift.classes_included }) : null,
    gift.claim_deadline ? t('gifts:list.claimBefore', { date: formatDate(gift.claim_deadline, i18n.language) }) : null,
  ].filter(Boolean);

  return (
    <article className='relative overflow-hidden rounded-[18px] bg-primary px-5 py-[18px] text-primary-foreground'>
      <div className='pointer-events-none absolute -right-10 -bottom-[70px] size-[190px] rounded-full bg-accent opacity-20' />
      <div className='relative flex flex-wrap items-center gap-[18px]'>
        <div className='flex min-w-0 flex-[1_1_220px] flex-col gap-1.5'>
          <p className='m-0 text-[10.5px] font-semibold tracking-[0.14em] text-secondary uppercase'>
            {t('gifts:list.giftFrom', { name: sender })}
          </p>
          <h4 className='m-0 font-title text-[28px] leading-[1.05] font-bold'>{gift.plan_name}</h4>
          {details.length ? <p className='m-0 text-[13px] leading-[1.4] opacity-85'>{details.join(' · ')}</p> : null}
        </div>
        <button
          type='button'
          onClick={() => onOpen(gift)}
          className='min-h-11 shrink-0 cursor-pointer rounded-full border-0 bg-white px-[22px] text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
        >
          {t('gifts:list.openGift')}
        </button>
      </div>
    </article>
  );
}

/** A gift already claimed or expired. */
export function ReceivedGiftCard({ gift }: { gift: GiftListItem }) {
  const { t, i18n } = useTranslation();
  const statusKey = giftStatusKey(gift);
  const sender = giftSenderLabel(gift, t);

  return (
    <article className='flex min-w-0 items-start gap-[13px] rounded-[14px] border border-primary-200 bg-white px-[13px] py-3'>
      <GiftDateBlock day={cardDay(gift)} soft />
      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        <div className='flex min-w-0 items-start justify-between gap-2'>
          <h4 className='m-0 min-w-0 font-title text-base leading-[1.15] font-semibold wrap-anywhere'>
            {gift.plan_name}
          </h4>
          <span
            className={cn(
              'shrink-0 rounded-full px-2.5 text-[11.5px] leading-[1.5] font-semibold',
              BADGE_TONE[statusKey],
            )}
          >
            {t(`gifts:status.${statusKey}`)}
          </span>
        </div>
        <p className='m-0 text-[12.5px] leading-[1.45] text-muted-foreground'>
          {t('gifts:list.fromName', { name: sender })}
          {gift.claimed_at
            ? ` · ${t('gifts:list.claimedOn', { date: formatDate(gift.claimed_at, i18n.language) })}`
            : ''}
        </p>
      </div>
    </article>
  );
}
