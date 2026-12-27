import { useCallback, useEffect, useRef, useState } from 'react';

import { addCalendarDays, type FreeTimes, toFreeTimes } from './rental-schedule';

import { DansshipAPI, type RentalSpaceSelection } from '@core/api';

const MAX_DAYS_PER_CALL = 62;

/**
 * Free hours of a space, loaded by ranges as the person moves through the
 * calendar. Changing the space or calling `reset` forgets what was loaded.
 */
export function useFreeTimes(selection: RentalSpaceSelection) {
  const [free, setFree] = useState<FreeTimes>({});
  const [hasError, setHasError] = useState(false);
  const spaceKey = JSON.stringify(selection);
  const generation = useRef(0);

  const reset = useCallback(() => {
    generation.current += 1;
    setFree({});
    setHasError(false);
  }, []);

  useEffect(reset, [reset, spaceKey]);

  /** False when some day could not be loaded. */
  const load = useCallback(
    async (fromDay: string, toDay: string): Promise<boolean> => {
      const current = generation.current;

      setHasError(false);

      for (let from = fromDay; from <= toDay; from = addCalendarDays(from, MAX_DAYS_PER_CALL)) {
        const last = addCalendarDays(from, MAX_DAYS_PER_CALL - 1);
        const { ok, data } = await DansshipAPI.studioRental.getFreeTimes({
          ...(JSON.parse(spaceKey) as RentalSpaceSelection),
          from_date: from,
          to_date: last < toDay ? last : toDay,
        });

        if (current !== generation.current) return false;

        if (!ok) {
          setHasError(true);

          return false;
        }

        setFree(loaded => ({ ...loaded, ...toFreeTimes(data) }));
      }

      return true;
    },
    [spaceKey],
  );

  return { free, hasError, load, reset };
}
