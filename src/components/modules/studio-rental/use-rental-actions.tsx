import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { RentalPaymentForm } from './rental-payment-form';
import { datesSummary, payablePayment, spaceTitle } from './rental-view';

import { ConfirmDialog } from '@components/modals';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@components/ui';
import { useHoldCampaigns } from '@contexts';
import { DansshipAPI, type RentalBooking } from '@core/api';
import { useCallablePromise, useDateLocale } from '@hooks';

/** Paying and cancelling a rental, with their dialogs, for every screen that shows one. */
export function useRentalActions(onChanged: () => void): {
  pay: (rental: RentalBooking) => void;
  cancel: (rental: RentalBooking) => void;
  dialogs: ReactNode;
} {
  const { t, i18n } = useTranslation();
  const locale = useDateLocale();
  const [paying, setPaying] = useState<RentalBooking | null>(null);
  const [cancelling, setCancelling] = useState<RentalBooking | null>(null);
  const { call: cancelRental, isLoading: isCancelling } = useCallablePromise((id: string) =>
    DansshipAPI.studioRental.cancelRequest(id),
  );
  const payment = paying ? payablePayment(paying) : undefined;

  useHoldCampaigns(Boolean(payment));

  const confirmCancel = async () => {
    if (!cancelling) return;

    const { ok } = await cancelRental(cancelling.id);

    if (ok) {
      toast.success(t('studioRental:mine.cancelled'));
    } else {
      toast.error(t('studioRental:mine.cancelFailed'));
    }

    setCancelling(null);
    onChanged();
  };

  const dialogs = (
    <>
      <Dialog open={Boolean(payment)} onOpenChange={open => !open && setPaying(null)}>
        <DialogContent className='flex max-h-[96dvh] flex-col gap-0 overflow-y-auto p-0 sm:max-w-3xl'>
          <DialogTitle className='sr-only'>
            {t(`studioRental:payment.${payment?.phase === 'balance' ? 'balanceTitle' : 'title'}`)}
          </DialogTitle>
          <DialogDescription className='sr-only'>{t('studioRental:payment.sendProof')}</DialogDescription>
          {paying && payment ? (
            <RentalPaymentForm
              rental={paying}
              payment={payment}
              leaveLabel={t('studioRental:payment.close')}
              onLeave={() => setPaying(null)}
              onSent={() => {
                setPaying(null);
                onChanged();
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={Boolean(cancelling)}
        onOpenChange={open => !open && setCancelling(null)}
        onConfirm={confirmCancel}
        title={t('studioRental:mine.cancelTitle')}
        description={
          cancelling
            ? t('studioRental:mine.cancelText', {
                name: spaceTitle(cancelling.space, t, i18n.language),
                when: datesSummary(cancelling.dates, t, locale),
              })
            : null
        }
        confirmLabel={t('studioRental:mine.cancel')}
        cancelLabel={t('studioRental:mine.keep')}
        loadingLabel={t('studioRental:mine.cancelling')}
        confirmVariant='destructive'
        isLoading={isCancelling}
      />
    </>
  );

  return { pay: setPaying, cancel: setCancelling, dialogs };
}
