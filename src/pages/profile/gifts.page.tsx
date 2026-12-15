import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { SectionHeading } from '@components/containers';
import {
  GiftCardInteractive,
  GiftClaimSuccess,
  GiftSendDateDialog,
  ReceivedGiftCard,
  ReceivedGiftHero,
  SentGiftCard,
  giftAwaitingSend,
  giftErrorMessage,
  giftSenderLabel,
} from '@components/modules/gifts';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@components/ui/dialog';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { DansshipAPI, GiftListItem } from '@core/api';
import { PageURLS } from '@core/constants';
import { useCallablePromise, usePromise } from '@hooks';

function GiftSection({
  title,
  highlighted = false,
  children,
}: {
  title: string;
  highlighted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className='flex flex-col gap-2.5'>
      <div className='flex items-center gap-2'>
        {highlighted ? <span className='size-1.5 rounded-full bg-primary' /> : null}
        <h3 className='m-0 text-[11px] leading-none font-semibold tracking-[0.12em] text-muted-foreground uppercase'>
          {title}
        </h3>
      </div>
      {children}
    </section>
  );
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <p className='m-0 rounded-2xl border border-dashed border-primary-200 bg-white/60 px-5 py-8 text-center text-sm text-muted-foreground'>
      {children}
    </p>
  );
}

function GiftsPage() {
  const { t } = useTranslation();
  const [openedGift, setOpenedGift] = useState<GiftListItem | null>(null);
  const [cardOpened, setCardOpened] = useState(false);
  const [claimedPlan, setClaimedPlan] = useState<string | null>(null);
  const [dateGift, setDateGift] = useState<GiftListItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const {
    response: sentResponse,
    isLoading: sentLoading,
    error: sentError,
    reFetch: reloadSent,
  } = usePromise(() => DansshipAPI.gifts.listSent());
  const {
    response: receivedResponse,
    isLoading: receivedLoading,
    error: receivedError,
    reFetch: reloadReceived,
  } = usePromise(() => DansshipAPI.gifts.listReceived());

  const { call: claimById, isLoading: isClaiming } = useCallablePromise((giftOrderId: string) =>
    DansshipAPI.gifts.claimGiftById(giftOrderId),
  );
  const { call: changeSendDate, isLoading: isSavingDate } = useCallablePromise(
    (giftOrderId: string, sendDate: string) => DansshipAPI.gifts.changeSendDate(giftOrderId, sendDate),
  );

  const sent = sentResponse?.data ?? [];
  const received = receivedResponse?.data ?? [];
  const isLoading = (sentLoading && !sentResponse) || (receivedLoading && !receivedResponse);
  const hasError =
    Boolean(sentError) ||
    Boolean(receivedError) ||
    Boolean(sentResponse && !sentResponse.ok) ||
    Boolean(receivedResponse && !receivedResponse.ok);

  const toSend = sent.filter(giftAwaitingSend);
  const alreadySent = sent.filter(gift => !toSend.includes(gift));
  const toClaim = received.filter(gift => gift.can_claim && gift.card_code);
  const claimed = received.filter(gift => !toClaim.includes(gift));

  const openGift = (gift: GiftListItem) => {
    setOpenedGift(gift);
    setCardOpened(false);
    setClaimedPlan(null);
  };

  const closeGift = (open: boolean) => {
    if (open || isClaiming) return;

    setOpenedGift(null);

    if (claimedPlan) void Promise.all([reloadReceived(), reloadSent()]);
  };

  const handleClaim = async () => {
    if (!openedGift) return;

    const { data, ok, error } = await claimById(openedGift.id);

    if (!ok) {
      toast.error(giftErrorMessage(error, t));

      return;
    }

    setClaimedPlan(data.plan_name);
  };

  const handleDownload = async (gift: GiftListItem) => {
    setDownloadingId(gift.id);

    try {
      await DansshipAPI.gifts.downloadCardPdf(gift.id);
    } catch {
      toast.error(t('gifts:list.downloadFailed'));
    } finally {
      setDownloadingId(null);
    }
  };

  const handleSaveDate = async (sendDate: string) => {
    if (!dateGift) return;

    const { data, ok, error } = await changeSendDate(dateGift.id, sendDate);

    if (!ok) {
      toast.error(giftErrorMessage(error, t, 'gifts:sendDate.saveFailed'));

      return;
    }

    toast.success(data.email_sent ? t('gifts:sendDate.sentNow') : t('gifts:sendDate.saved'));
    setDateGift(null);
    await reloadSent();
  };

  return (
    <div className='max-w-6xl mx-auto py-10 px-4 pt-20'>
      <SectionHeading title={t('profile:gifts.title')} subtitle={t('profile:gifts.subtitle')} />

      <div className='bg-white rounded-lg shadow-sm border border-gray-100 p-6'>
        {isLoading ? (
          <p className='text-gray-500'>{t('profile:gifts.loading')}</p>
        ) : hasError ? (
          <p className='text-alert-600'>{t('profile:gifts.loadFailed')}</p>
        ) : (
          <Tabs defaultValue='received'>
            <TabsList className='mb-4 h-auto flex-wrap gap-1 border border-gray-200 bg-white p-1 shadow-sm'>
              <TabsTrigger value='received'>{t('profile:gifts.received')}</TabsTrigger>
              <TabsTrigger value='sent'>{t('profile:gifts.sent')}</TabsTrigger>
            </TabsList>

            <TabsContent value='received' className='flex flex-col gap-6'>
              <GiftSection title={t('gifts:list.toClaim')} highlighted>
                {toClaim.length ? (
                  toClaim.map(gift => <ReceivedGiftHero key={gift.id} gift={gift} onOpen={openGift} />)
                ) : (
                  <EmptyNote>{t('gifts:list.noneToClaim')}</EmptyNote>
                )}
              </GiftSection>
              {claimed.length ? (
                <GiftSection title={t('gifts:list.claimed')}>
                  {claimed.map(gift => (
                    <ReceivedGiftCard key={gift.id} gift={gift} />
                  ))}
                </GiftSection>
              ) : null}
              <p className='m-0 text-[12.5px] text-muted-foreground'>{t('gifts:list.scheduledNote')}</p>
            </TabsContent>

            <TabsContent value='sent' className='flex flex-col gap-6'>
              {!sent.length ? (
                <p className='text-gray-500'>{t('profile:gifts.emptySent')}</p>
              ) : (
                <>
                  <GiftSection title={t('gifts:list.toSend')} highlighted>
                    {toSend.length ? (
                      toSend.map(gift => (
                        <SentGiftCard
                          key={gift.id}
                          gift={gift}
                          isDownloading={downloadingId === gift.id}
                          onDownload={handleDownload}
                          onChangeDate={setDateGift}
                        />
                      ))
                    ) : (
                      <EmptyNote>{t('gifts:list.noneToSend')}</EmptyNote>
                    )}
                  </GiftSection>
                  {alreadySent.length ? (
                    <GiftSection title={t('gifts:list.sentSection')}>
                      {alreadySent.map(gift => (
                        <SentGiftCard
                          key={gift.id}
                          gift={gift}
                          isDownloading={downloadingId === gift.id}
                          onDownload={handleDownload}
                          onChangeDate={setDateGift}
                        />
                      ))}
                    </GiftSection>
                  ) : null}
                </>
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>

      <Dialog open={Boolean(openedGift)} onOpenChange={closeGift}>
        <DialogContent className='sm:max-w-110'>
          <DialogHeader>
            <DialogTitle>{t('gifts:list.yourGift')}</DialogTitle>
          </DialogHeader>
          {openedGift?.card_code ? (
            <div className='flex flex-col gap-4'>
              <GiftCardInteractive
                key={openedGift.id}
                className='max-w-90'
                imageUrl={DansshipAPI.gifts.cardImageUrl(openedGift.card_code)}
                recipientName={openedGift.recipient_name}
                senderLabel={giftSenderLabel(openedGift, t)}
                message={openedGift.message}
                onOpened={() => setCardOpened(true)}
              />
              {claimedPlan ? (
                <GiftClaimSuccess planName={claimedPlan} />
              ) : cardOpened ? (
                <Button color='primary' variant='solid' className='w-full' disabled={isClaiming} onClick={handleClaim}>
                  {isClaiming ? t('gifts:claimProcessing') : t('gifts:claimCta')}
                </Button>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {dateGift ? (
        <GiftSendDateDialog
          open
          onOpenChange={open => {
            if (!open) setDateGift(null);
          }}
          recipientName={dateGift.recipient_name}
          currentDate={dateGift.scheduled_send_date}
          maxDate={dateGift.max_send_date}
          sendHour={dateGift.send_hour}
          isSaving={isSavingDate}
          onSave={handleSaveDate}
        />
      ) : null}
    </div>
  );
}

export const SecureGiftsPage = SecurityGuard(GiftsPage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
