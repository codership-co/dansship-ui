import { format, parseISO } from 'date-fns';

import { toColombiaDateKey } from '@helpers';
import { useDateLocale } from '@hooks';

export function useInvoicingDates() {
  const locale = useDateLocale();
  const day = (key: string) => format(parseISO(key), 'd MMM yyyy', { locale });

  return {
    /** Calendar date (YYYY-MM-DD). */
    day,
    /** Bogotá calendar day of an instant. */
    instant: (value: string) => day(toColombiaDateKey(new Date(value))),
  };
}
