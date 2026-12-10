import { Button } from 'polpo/components';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { SpinnerLoader } from '@components/loaders';
import { PaymentStatusBadge } from '@components/modules/payments/payment-status-badge';
import {
  DansshipAPI,
  PaymentMethod,
  PaymentProofContentTypesList,
  PaymentStatus,
  readGuestPass,
  type GuestPaymentStatus,
  type PaymentProofContentType,
  type StoredGuestPass,
} from '@core/api';
import { PageURLS } from '@core/constants';
import { formatPrice } from '@helpers';
import { usePromise } from '@hooks';

/** Where a guest purchase (no session) lands after the checkout. */
export function GuestPaymentResult() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const location = useLocation();
  const intentId = (params.get('intentId') ?? '').trim();
  const state = (location.state ?? {}) as { email?: string; free?: boolean };
  const stored = intentId ? readGuestPass(intentId) : null;
  const { response, isLoading, reFetch } = usePromise(
    () => DansshipAPI.guestCheckout.getPayment(intentId, stored?.pass ?? ''),
    Boolean(stored),
    [intentId],
  );
  const payment = response?.ok ? response.data : null;

  return (
    <div className='mx-auto grid max-w-xl gap-5 pb-8' data-sentry-mask>
      {stored && isLoading && !response ? <SpinnerLoader /> : null}
      {payment && stored ? <GuestPaymentSummary payment={payment} stored={stored} onChanged={reFetch} /> : null}
      <section className='grid gap-2 rounded-2xl border border-border bg-white p-4'>
        <p className='m-0 text-base font-semibold'>{t('eventos:guest.resultTitle')}</p>
        <p className='m-0 text-sm text-muted-foreground'>{resultText(t, stored, state)}</p>
        <p className='m-0 text-sm text-muted-foreground'>{t('eventos:guest.createAccountHint')}</p>
        <div className='flex flex-wrap justify-end gap-2'>
          <Link className='self-center text-sm font-semibold text-primary' to={PageURLS.eventos} viewTransition>
            {t('eventos:landing.backToEvents')}
          </Link>
          <Button
            type='button'
            color='primary'
            variant='outlined'
            onClick={() => navigate(PageURLS.auth.signup, { viewTransition: true })}
          >
            {t('eventos:guest.createAccount')}
          </Button>
        </div>
      </section>
    </div>
  );
}

function resultText(
  t: (key: string, options?: Record<string, unknown>) => string,
  stored: StoredGuestPass | null,
  state: { email?: string; free?: boolean },
): string {
  if (state.free && state.email) return t('eventos:guest.resultFree', { email: state.email });

  if (!stored) return t('eventos:guest.resultNoPass');

  if (stored.tickets && stored.inbox) {
    return t('eventos:guest.resultTicketsShared', { email: stored.email, inbox: stored.inbox });
  }

  return t(stored.tickets ? 'eventos:guest.resultTicketsOwn' : 'eventos:guest.resultPaid', { email: stored.email });
}

interface GuestPaymentSummaryProps {
  payment: GuestPaymentStatus;
  stored: StoredGuestPass;
  onChanged: () => void;
}

/** Status and amount of the payment, and the proof upload while the pass lasts (transfer only). */
function GuestPaymentSummary({ payment, stored, onChanged }: GuestPaymentSummaryProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const canUpload =
    payment.payment_method_type === PaymentMethod.TRANSFER &&
    !payment.proof_uploaded &&
    payment.status !== PaymentStatus.APPROVED &&
    payment.status !== PaymentStatus.REJECTED;

  const upload = async (file: File) => {
    if (!PaymentProofContentTypesList.includes(file.type as PaymentProofContentType)) {
      toast(t('payments:proofInvalidTypeDesc'));

      return;
    }

    setUploading(true);
    try {
      await DansshipAPI.guestCheckout.uploadProof(payment.id, stored.pass, file);
      toast.success(t('payments:proofUploadSuccess'));
      onChanged();
    } catch {
      toast.error(t('payments:proofUploadFailedDesc'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className='grid justify-items-center gap-3 rounded-2xl border border-border bg-white p-5 text-center'>
      <PaymentStatusBadge status={payment.status} />
      <p className='m-0 font-title text-2xl font-bold'>{formatPrice(payment.amount, payment.currency)}</p>
      {payment.proof_uploaded ? (
        <p className='m-0 text-sm text-muted-foreground'>{t('eventos:guest.proofUploaded')}</p>
      ) : null}
      {canUpload ? (
        <>
          <p className='m-0 w-full rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900'>
            {t('payments:proofMissingOnResult')}
          </p>
          <input
            ref={input}
            type='file'
            hidden
            accept={PaymentProofContentTypesList.join(',')}
            onChange={change => {
              const file = change.target.files?.[0];

              change.target.value = '';

              if (file) void upload(file);
            }}
          />
          <Button
            type='button'
            size='small'
            color='primary'
            variant='outlined'
            isLoading={uploading}
            onClick={() => input.current?.click()}
          >
            {t('payments:uploadProof')}
          </Button>
        </>
      ) : null}
    </section>
  );
}
