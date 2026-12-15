import { Button } from 'polpo/components';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';

import { GiftCardInteractive } from './gift-card-interactive';
import { GiftClaimSuccess } from './gift-claim-success';
import { giftErrorMessage, giftSenderLabel, giftPlanLine } from './gift-copy';
import { GiftSignInDialog } from './gift-sign-in-dialog';

import { Section, SectionHeading } from '@components/containers';
import { Spinner } from '@components/loaders';
import { useAuth } from '@contexts';
import { DansshipAPI, DansshipAPIError, GiftClaimKey, GiftClaimPreview } from '@core/api';
import { PageURLS } from '@core/constants';
import { clearPendingGiftClaim, formatDateTime, setPendingGiftClaim } from '@helpers';
import { useCallablePromise } from '@hooks';

/**
 * The gift page opened from the card QR or the email (ADR-074). Public: the card
 * is shown first, and an account is asked only on «Reclamar regalo». Coming back
 * signed in, she opens the card again and claims it herself.
 */
export function GiftClaimLanding({ claimKey }: { claimKey: GiftClaimKey | null }) {
  const { t, i18n } = useTranslation();
  const { isAuthenticated, ready, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [preview, setPreview] = useState<GiftClaimPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [isOpened, setIsOpened] = useState(false);
  const [claimedPlan, setClaimedPlan] = useState<string | null>(null);
  const [emailMismatch, setEmailMismatch] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  // A new key puts the card back in its envelope.
  const [cardRound, setCardRound] = useState(0);

  const { call: previewClaim } = useCallablePromise((key: GiftClaimKey) => DansshipAPI.gifts.previewClaim(key));
  const { call: claimGift, isLoading: isClaiming } = useCallablePromise((key: GiftClaimKey) =>
    DansshipAPI.gifts.claimByKey(key),
  );

  useEffect(() => {
    if (!claimKey) {
      setPreviewError(t('gifts:noToken'));

      return;
    }

    let cancelled = false;

    void previewClaim(claimKey).then(({ data, ok, error }) => {
      if (cancelled) return;

      if (!ok) {
        setPreviewError(giftErrorMessage(error, t));

        return;
      }

      setPreview(data);
    });

    return () => {
      cancelled = true;
    };
  }, [claimKey, previewClaim, t]);

  const handleClaim = useCallback(async () => {
    if (!claimKey) return;

    if (!isAuthenticated) {
      setPendingGiftClaim(claimKey);
      setSignInOpen(true);

      return;
    }

    const { data, ok, error } = await claimGift(claimKey);

    if (!ok) {
      if (error instanceof DansshipAPIError && String(error.body.error_code) === 'GIFT_EMAIL_MISMATCH') {
        setEmailMismatch(true);

        return;
      }

      toast.error(giftErrorMessage(error, t));

      return;
    }

    clearPendingGiftClaim();
    setClaimedPlan(data.plan_name);
  }, [claimGift, claimKey, isAuthenticated, t]);

  const goToAuth = (path: string) => {
    setSignInOpen(false);
    navigate(path, { state: { from: location } });
  };

  const signOutAndRetry = async () => {
    if (claimKey) setPendingGiftClaim(claimKey);

    await logout();
    setEmailMismatch(false);
    setIsOpened(false);
    setCardRound(round => round + 1);
  };

  if (previewError) {
    return (
      <Section navbarPadding>
        <SectionHeading title={t('gifts:claimTitle')} subtitle={previewError} />
      </Section>
    );
  }

  if (!ready || !preview) {
    return (
      <Section navbarPadding className='grid place-content-center min-h-[50dvh]'>
        <Spinner />
      </Section>
    );
  }

  if (emailMismatch) {
    return (
      <Section navbarPadding>
        <SectionHeading title={t('gifts:claimTitle')} subtitle={t('gifts:emailMismatch')} />
        <div className='mx-auto grid max-w-lg gap-4 rounded-lg border border-gray-200 bg-white p-6 shadow-sm'>
          <p className='m-0 text-gray-900'>{t('gifts:mismatchHelp')}</p>
          <div className='flex justify-end'>
            <Button color='primary' variant='solid' onClick={() => void signOutAndRetry()}>
              {t('gifts:signOut')}
            </Button>
          </div>
        </div>
      </Section>
    );
  }

  const senderLabel = giftSenderLabel(preview, t);

  return (
    <Section navbarPadding>
      <div className='mx-auto flex max-w-md flex-col items-center gap-2 text-center'>
        <h1 className='m-0 font-title text-3xl font-bold text-primary'>
          {isOpened ? t('gifts:landing.openedTitle') : t('gifts:landing.title', { name: preview.recipient_name })}
        </h1>
        <p className='m-0 text-muted-foreground'>
          {isOpened ? t('gifts:landing.openedSubtitle') : t('gifts:landing.subtitle')}
        </p>
      </div>

      <div className='mx-auto mt-6 flex w-full max-w-105 flex-col gap-5'>
        <GiftCardInteractive
          key={cardRound}
          imageUrl={DansshipAPI.gifts.cardImageUrl(preview.card_code)}
          recipientName={preview.recipient_name}
          senderLabel={senderLabel}
          message={preview.message}
          onOpened={() => setIsOpened(true)}
        />

        {isOpened ? (
          <div className='flex flex-col gap-3 rounded-[14px] border border-primary-200 bg-white p-5'>
            {claimedPlan ? (
              <GiftClaimSuccess planName={claimedPlan} />
            ) : (
              <>
                <p className='m-0 text-sm text-gray-900'>
                  <span className='font-medium text-gray-700'>{t('gifts:planLabel')}: </span>
                  {giftPlanLine(preview, t)}
                </p>
                {preview.claim_deadline ? (
                  <p className='m-0 text-sm text-gray-600'>
                    {t('gifts:claimDeadline', { date: formatDateTime(preview.claim_deadline, i18n.language) })}
                  </p>
                ) : null}
                <Button color='primary' variant='solid' className='w-full' disabled={isClaiming} onClick={handleClaim}>
                  {isClaiming ? t('gifts:claimProcessing') : t('gifts:claimCta')}
                </Button>
              </>
            )}
          </div>
        ) : null}
      </div>

      <GiftSignInDialog
        open={signInOpen}
        onOpenChange={setSignInOpen}
        onSignIn={() => goToAuth(PageURLS.auth.login)}
        onSignUp={() => goToAuth(PageURLS.auth.signup)}
      />
    </Section>
  );
}
