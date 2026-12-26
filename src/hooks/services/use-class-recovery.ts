import { useEffect, useMemo, useState } from 'react';

import { RESUME_REVALIDATE, usePromise } from '../use-promise';

import { DansshipAPI, type ClassRecoveryPreview, type RecoverySelection } from '@core/api';

const QUOTE_DEBOUNCE_MS = 250;

/** Lost and unused credits the student can pay to recover (ADR-056). */
export const useRecoverableClasses = () => {
  const { response, isLoading, reFetch } = usePromise(
    () => DansshipAPI.classRecovery.getRecoverable(),
    true,
    [],
    RESUME_REVALIDATE,
  );

  const subscriptions = useMemo(() => response?.data?.subscriptions ?? [], [response?.data?.subscriptions]);

  return {
    subscriptions,
    settings: response?.data?.settings ?? null,
    isLoading,
    hasError: Boolean(response && !response.ok),
    reload: reFetch,
  };
};

/**
 * What the API would charge for a selection. Null while there is no answer for this exact selection,
 * so an amount never stays next to a different number of classes.
 */
export const useRecoveryQuote = (selection: RecoverySelection): ClassRecoveryPreview | null => {
  const [quote, setQuote] = useState<ClassRecoveryPreview | null>(null);
  const key = JSON.stringify(selection);

  useEffect(() => {
    const current = JSON.parse(key) as RecoverySelection;
    let isCurrent = true;

    setQuote(null);

    if (!current.booking_ids.length && !current.unused_credits.length) return;

    const timeout = setTimeout(() => {
      void DansshipAPI.classRecovery.preview(current).then(result => {
        if (isCurrent && result.ok) setQuote(result.data);
      });
    }, QUOTE_DEBOUNCE_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timeout);
    };
  }, [key]);

  return quote;
};

export const useClassRecoverySettings = (enabled = true) => {
  const { response, isLoading, reFetch } = usePromise(() => DansshipAPI.classRecoveryAdmin.getSettings(), enabled);

  return { settings: response?.data ?? null, isLoading, reload: reFetch };
};

export const useUserClassRecoveries = (userId: string | undefined) => {
  const { response, isLoading, reFetch } = usePromise(
    () => DansshipAPI.classRecoveryAdmin.getUserRecoveries(userId ?? ''),
    Boolean(userId),
    [userId],
  );

  return { data: response?.data ?? null, isLoading, reload: reFetch };
};

export const useClassRecoveryReview = (paymentIntentId: string | undefined, enabled: boolean) => {
  const { response, isLoading, reFetch } = usePromise(
    () => DansshipAPI.classRecoveryAdmin.getPaymentReview(paymentIntentId ?? ''),
    enabled && Boolean(paymentIntentId),
    [paymentIntentId],
  );

  return { review: response?.data ?? null, isLoading, reload: reFetch };
};
