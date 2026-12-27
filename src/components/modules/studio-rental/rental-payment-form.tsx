import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { balanceDeadline, datesSummary, formatDay, formatDeadline, spaceTitle } from './rental-view';
import { PANE_BODY, PANE_FOOTER, PaneHeading } from './wizard-pane';

import { CheckoutPaymentProofForm } from '@components/forms/checkout-payment-proof-form';
import { DansshipAPI, PaymentMethod, type RentalBooking, type RentalBookingPayment } from '@core/api';
import { captureUnexpectedException } from '@core/sentry';
import { cn, formatPrice } from '@helpers';
import { useDateLocale } from '@hooks';

interface RentalPaymentFormProps {
  rental: RentalBooking;
  payment: RentalBookingPayment;
  leaveLabel: string;
  onLeave: () => void;
  onSent: () => void;
}

/** Pays a rental that already exists: the deposit, the balance or all of it, by QR. */
export function RentalPaymentForm({ rental, payment, leaveLabel, onLeave, onSent }: RentalPaymentFormProps) {
  const { t, i18n } = useTranslation();
  const locale = useDateLocale();
  const amount = Number(payment.amount);
  const isBalance = payment.phase === 'balance';

  const sendProof = async (file: File) => {
    try {
      await DansshipAPI.payments.uploadProof(payment.id, file);
    } catch (error) {
      toast.error(t('payments:proofUploadFailedDesc'));
      captureUnexpectedException(error, { tags: { flow: 'studio-rental.proof', intent_id: payment.id } });

      return;
    }

    toast.success(t('studioRental:payment.sent'));
    onSent();
  };

  const balanceDay = isBalance ? balanceDeadline(rental) : null;
  const deadline = balanceDay
    ? t('studioRental:payment.balanceUntil', { date: formatDay(balanceDay, locale) })
    : payment.expires_at && !isBalance
      ? t('studioRental:payment.heldUntil', { date: formatDeadline(payment.expires_at, locale) })
      : t('studioRental:payment.sendProof');

  return (
    <CheckoutPaymentProofForm
      hideSummary
      currency={rental.currency}
      paymentMethod={PaymentMethod.TRANSFER}
      finalPrice={amount}
      amountToCharge={amount}
      walletAmountApplied={Number(payment.wallet_amount_applied)}
      confirmLabel={t('studioRental:payment.submit')}
      backLabel={leaveLabel}
      bodyClassName={PANE_BODY}
      footerClassName={cn(
        'flex-nowrap [&>button]:min-h-11 [&>button]:flex-1 [&>button]:justify-center [&>button]:px-3 md:[&>button]:flex-none',
        PANE_FOOTER,
      )}
      topSlot={
        <div className='grid gap-4'>
          <PaneHeading
            title={t(`studioRental:payment.${isBalance ? 'balanceTitle' : 'title'}`)}
            subtitle={`${spaceTitle(rental.space, t, i18n.language)} · ${datesSummary(rental.dates, t, locale)}`}
          />
          <p role='status' className='m-0 rounded-lg bg-muted px-3.5 py-3 text-sm font-medium'>
            {deadline}
          </p>
          <p className='m-0 flex items-baseline justify-between gap-4'>
            <span className='font-semibold'>{t('studioRental:payment.toPay')}</span>
            <strong className='font-title text-xl text-primary'>{formatPrice(amount, rental.currency)}</strong>
          </p>
        </div>
      }
      onClose={onLeave}
      onBack={onLeave}
      onConfirmWithProof={sendProof}
      onSubmit={onSent}
    />
  );
}
