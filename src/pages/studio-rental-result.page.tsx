import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { type LoaderFunctionArgs, useLoaderData, useRevalidator } from 'react-router';

import { RentalDetail } from '@components/modules/studio-rental';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { DansshipAPI, type RentalBooking } from '@core/api';
import { PageURLS } from '@core/constants';
import { useMetaPixelPurchase } from '@hooks';

export interface StudioRentalResultLoaderData {
  rental: RentalBooking | null;
  /** The payment the person comes from; otherwise the last one of the rental. */
  paymentId: string | null;
}

/** Opens a rental by its id or by the id of one of its payments (emails and payment links). */
export async function StudioRentalResultLoader({ url }: LoaderFunctionArgs): Promise<StudioRentalResultLoaderData> {
  const rentalId = url.searchParams.get('rentalId');
  const paymentId = url.searchParams.get('intentId') || url.searchParams.get('bold-order-id');

  if (rentalId) {
    const { data } = await DansshipAPI.studioRental.getBooking(rentalId);

    return { rental: data, paymentId };
  }

  if (!paymentId) return { rental: null, paymentId: null };

  const { data } = await DansshipAPI.studioRental.getMyBookings();

  return {
    rental: data?.find(rental => rental.payments.some(payment => payment.id === paymentId)) ?? null,
    paymentId,
  };
}

function StudioRentalResultPage() {
  const { t } = useTranslation();
  const revalidator = useRevalidator();
  const { rental, paymentId } = useLoaderData<StudioRentalResultLoaderData>();
  const payment = rental?.payments.find(({ id }) => id === paymentId) ?? rental?.payments.at(-1);

  useMetaPixelPurchase(
    rental && payment
      ? {
          intentId: payment.id,
          status: payment.status,
          amount: Number(payment.amount),
          walletAmountApplied: Number(payment.wallet_amount_applied),
          currency: rental.currency,
        }
      : null,
  );

  return (
    <div className='mx-auto max-w-5xl px-4 pt-28 pb-10'>
      {rental ? (
        <RentalDetail rental={rental} onChanged={() => void revalidator.revalidate()} />
      ) : (
        <section className='grid justify-items-center gap-4 rounded-2xl border border-border bg-white px-6 py-16 text-center'>
          <p className='m-0 whitespace-pre-line'>{t('studioRental:detail.notFound')}</p>
          <Button
            type='button'
            color='primary'
            className='min-h-11'
            isLoading={revalidator.state === 'loading'}
            onClick={() => void revalidator.revalidate()}
          >
            {t('studioRental:detail.retry')}
          </Button>
        </section>
      )}
    </div>
  );
}

export const SecureStudioRentalResultPage = SecurityGuard(StudioRentalResultPage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled, FEATURE_FLAG.isStudioRentalRequestsPageEnabled],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
