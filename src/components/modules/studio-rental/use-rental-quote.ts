import { useEffect, useState } from 'react';

import { DansshipAPI, type RentalQuote, type RentalQuotePayload } from '@core/api';

/** Lets quick taps on several hours end in one request. */
const QUOTE_DELAY_MS = 250;

interface QuoteResult {
  key: string;
  quote: RentalQuote | null;
  error: unknown;
}

/** The price the API gives to what is chosen now; an older answer is never shown as current. */
export function useRentalQuote(payload: RentalQuotePayload | null) {
  const key = payload ? JSON.stringify(payload) : '';
  const [result, setResult] = useState<QuoteResult | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!key) return;

    let isCurrent = true;
    const timer = window.setTimeout(async () => {
      const { data, error } = await DansshipAPI.studioRental.quote(JSON.parse(key) as RentalQuotePayload);

      if (isCurrent) setResult({ key, quote: data, error });
    }, QUOTE_DELAY_MS);

    return () => {
      isCurrent = false;
      window.clearTimeout(timer);
    };
  }, [attempt, key]);

  const current = result && result.key === key ? result : null;

  return {
    quote: current?.quote ?? null,
    /** The last price received, to keep it on screen while the next one arrives. */
    latestQuote: result?.quote ?? null,
    error: current?.error ?? null,
    isLoading: Boolean(key) && !current,
    retry: () => {
      setResult(null);
      setAttempt(count => count + 1);
    },
  };
}
