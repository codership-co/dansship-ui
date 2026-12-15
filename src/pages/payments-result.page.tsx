import { Button } from 'polpo/components';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { LoaderFunctionArgs, redirect, useLoaderData, useRevalidator } from 'react-router';
import { toast } from 'sonner';

import { Section } from '@components/containers';
import { PaymentStatusBadge, UserPaymentHistory } from '@components/modules';
import { GiftPaymentResult } from '@components/modules/gifts';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import {
  DansshipAPI,
  PaymentIntentDetail,
  PaymentMethod,
  PaymentProofContentType,
  PaymentProofContentTypesList,
  PaymentStatus,
} from '@core/api';
import { PageURLS } from '@core/constants';
import { cn, formatDateTime, formatPrice, paymentBreakdown } from '@helpers';
import { useCallablePromise, useMetaPixelPurchase } from '@hooks';

export interface PaymentsResultsLoaderData {
  intentId: string;
  boldStatusParam: string;
  intent: PaymentIntentDetail | null;
}

export async function PaymentsResultsLoader({ url }: LoaderFunctionArgs): Promise<PaymentsResultsLoaderData> {
  const intentIdParam = url.searchParams.get('intentId');
  const boldIntentIdParam = url.searchParams.get('bold-order-id');
  const boldStatusParam = url.searchParams.get('bold-tx-status') || '';
  const intentId = (intentIdParam || boldIntentIdParam || '').trim();

  if (!intentId) {
    return {
      intentId: '',
      boldStatusParam,
      intent: null,
    };
  }

  const { data } = await DansshipAPI.payments.getIntent(intentId);

  if (data?.purchase_type === 'studio_rental' && intentId) {
    const params = new URLSearchParams(url.search);
    params.set('intentId', intentId);
    throw redirect(`${PageURLS.studioRentalResult}?${params.toString()}`);
  }

  return {
    intentId,
    boldStatusParam,
    intent: data,
  };
}

function PaymentsResultPage() {
  const { t, i18n } = useTranslation();
  const revalidator = useRevalidator();
  const { intent, intentId } = useLoaderData<PaymentsResultsLoaderData>();

  useMetaPixelPurchase(
    intent
      ? {
          intentId: intent.id,
          status: intent.status,
          amount: intent.amount,
          walletAmountApplied: intent.wallet_amount_applied,
          currency: intent.currency,
        }
      : null,
  );
  const { call: getProofViewUrlPromise, isLoading: isGettingProofViewUrl } = useCallablePromise((id: string) =>
    DansshipAPI.payments.getProofViewUrl(id),
  );
  const { call: uploadProofPromise, isLoading: isUploadingProof } = useCallablePromise((id: string, file: File) =>
    DansshipAPI.payments.uploadProof(id, file),
  );

  const getProofViewUrl = useCallback(
    async (id: string) => {
      const { ok, data } = await getProofViewUrlPromise(id);

      if (ok) {
        window.open(data.view_url, '_blank', 'noopener,noreferrer');
      }
    },
    [getProofViewUrlPromise],
  );

  const uploadProof = useCallback(
    async (id: string, file: File) => {
      try {
        await uploadProofPromise(id, file);
        toast.success(t('payments:proofUploadSuccess'));
        revalidator.revalidate();
      } catch {
        toast.error(t('payments:proofUploadFailedDesc'));
      }
    },
    [revalidator, t, uploadProofPromise],
  );

  const handleUploadProof = (intentId: string) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = PaymentProofContentTypesList.join(',');

    input.onchange = async () => {
      const file = input.files?.[0] ?? null;

      if (!file) return;

      if (!PaymentProofContentTypesList.includes(file.type as PaymentProofContentType)) {
        toast(t('payments:proofInvalidTypeDesc'));

        return;
      }

      await uploadProof(intentId, file);
    };

    input.click();
  };

  const canUploadProof =
    intent?.payment_method_type === PaymentMethod.TRANSFER &&
    intent.status !== PaymentStatus.APPROVED &&
    intent.status !== PaymentStatus.REJECTED;

  return (
    <section className='grid gap-20' data-sentry-mask>
      {intent && (
        <Section contentClassName='grid gap-20' navbarPadding>
          {intent.is_gift ? <GiftPaymentResult paymentIntentId={intent.id} /> : null}
          <section className='rounded-2xl shadow-2xl'>
            <section className='grid gap-8 overflow-hidden rounded-2xl bg-white p-4 sm:p-8 md:grid-cols-[1fr_1fr]'>
              <section className='relative min-h-70 bg-accent px-8 py-16 rounded-lg shadow-lg'>
                <img
                  src='/assets/images/bailarina.png'
                  alt='Dansship'
                  className='absolute w-40 xs:w-50 sm:w-60 md:w-60/100 bottom-1/2 right-1/2 translate-1/2'
                />
              </section>
              <section className='grid content-center gap-4 py-14 relative bg-white min-w-0'>
                <h4 className='m-0 text-center'>{intent.purchase_reference?.human_identifier}</h4>
                {intent.payment_method_type === PaymentMethod.CARD &&
                  ['pending', 'pending_manual_review'].includes(intent.status) && (
                    <p className='m-0 text-center'>{t('payments:result.description')}</p>
                  )}

                <section className='grid place-content-center gap-1 justify-items-center py-4'>
                  <PaymentStatusBadge status={intent.status} />
                  <small className='m-0'>{t('payments:currentIntentStatus')}</small>
                </section>

                <section className='border py-4 border-gray-200 rounded-2xl overflow-x-auto'>
                  {[
                    {
                      label: t('payments:createdAt'),
                      value: formatDateTime(intent.created_at, i18n.language),
                    },
                    {
                      label: t('payments:referenceId'),
                      value: <span className='font-code'>{intent.reference_id}</span>,
                    },
                    {
                      label: t('payments:methodLabel'),
                      value: t(`payments:method.${intent.payment_method_type}`),
                    },
                    {
                      label: '',
                      value: '',
                    },
                    ...paymentBreakdown(intent).map(({ labelKey, amount }) => ({
                      label: t(labelKey),
                      value: formatPrice(amount, intent.currency),
                    })),
                    {
                      label: t('payments:ammount'),
                      value: formatPrice(intent.amount, intent.currency),
                    },
                  ].map(({ label, value }, index) => (
                    <section
                      key={`${label}-${index}`}
                      className={cn(
                        'grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-3',
                        label && 'px-4 py-2 hover:bg-gray-100',
                        !label && 'border-b border-gray-200 my-4',
                      )}
                    >
                      {label && (
                        <>
                          <small className='m-0 whitespace-nowrap'>{label}</small>
                          <span className='min-w-4 self-center border-b border-dashed border-gray-300' />
                          <small className='m-0 text-right whitespace-nowrap'>{value}</small>
                        </>
                      )}
                    </section>
                  ))}
                </section>

                <section className='flex min-w-0 overflow-hidden rounded-2xl bg-gray-200/60'>
                  <small className='m-0 block shrink-0 bg-gray-200 px-4 py-2'>{t('payments:intentId')}</small>
                  <small className='m-0 block min-w-0 flex-1 truncate font-code px-4 py-2'>{intent.id}</small>
                </section>

                <section
                  className={cn(
                    'mt-4 flex flex-wrap items-center gap-4',
                    canUploadProof ? 'justify-end' : 'justify-center',
                  )}
                >
                  {canUploadProof && !intent.proof_url && (
                    <p className='m-0 w-full rounded-lg bg-amber-50 px-4 py-3 text-center text-sm text-amber-900'>
                      {t('payments:proofMissingOnResult')}
                    </p>
                  )}
                  {canUploadProof && (
                    <Button
                      size='small'
                      color='primary'
                      variant='outlined'
                      isLoading={isUploadingProof}
                      onClick={() => void handleUploadProof(intent.id)}
                    >
                      {t('payments:uploadProof')}
                    </Button>
                  )}

                  {intent.proof_url && (
                    <Button
                      size='small'
                      color='primary'
                      variant='outlined'
                      isLoading={isGettingProofViewUrl}
                      onClick={() => void getProofViewUrl(intent.id)}
                    >
                      {t('payments:viewProof')}
                    </Button>
                  )}
                </section>
              </section>
            </section>
          </section>
        </Section>
      )}

      {!intent && (
        <Section contentClassName='grid gap-20' navbarPadding>
          <section className='rounded-2xl shadow-2xl'>
            <section className='bg-white rounded-2xl grid md:grid-cols-[3fr_2fr] overflow-hidden'>
              <section className='grid px-8 py-40 place-content-center gap-4 justify-items-center text-center'>
                <p className='whitespace-pre-line m-0'>
                  {t(intentId ? 'payments:intentDetailsNotFound' : 'payments:intentDetailsMissing')}
                </p>
                {intentId ? (
                  <section className='flex min-w-0 overflow-hidden rounded-2xl bg-gray-200/60'>
                    <small className='m-0 block shrink-0 bg-gray-200 px-4 py-2'>{t('payments:intentId')}</small>
                    <small className='m-0 block min-w-0 flex-1 truncate font-code px-4 py-2'>{intentId}</small>
                  </section>
                ) : null}
                {intentId ? (
                  <Button
                    color='primary'
                    onClick={() => revalidator.revalidate()}
                    isLoading={revalidator.state === 'loading'}
                  >
                    {t('payments:retryIntentDetails')}
                  </Button>
                ) : null}
              </section>
              <section className='relative bg-primary hidden md:block'>
                <img
                  src='/assets/images/bailarina.png'
                  alt='Dansship'
                  className='absolute w-60/100 bottom-1/2 right-1/2 translate-1/2'
                />
              </section>
            </section>
          </section>
        </Section>
      )}

      <Section contentClassName='grid gap-20'>
        <UserPaymentHistory title={t('payments:result.historyTitle')} />
      </Section>
    </section>
  );
}

export const SecurePaymentsResultPage = SecurityGuard(PaymentsResultPage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled, FEATURE_FLAG.isPaymentsResultsPageEnabled],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
