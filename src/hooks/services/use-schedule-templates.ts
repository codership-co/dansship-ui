import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { usePromise } from '../use-promise';

import { DansshipAPI, scheduleErrorKey } from '@core/api';

interface ApiResult<Data> {
  ok: boolean;
  data: Data | null;
  error: unknown;
}

/** Runs one change of the schedule at a time and tells the result with a toast. */
export const useScheduleAction = () => {
  const { t } = useTranslation();
  const [isRunning, setIsRunning] = useState(false);

  const run = useCallback(
    async <Data>(
      action: () => Promise<unknown>,
      messages: { success: string; failed: string },
    ): Promise<ApiResult<Data>> => {
      setIsRunning(true);

      try {
        const result = (await action()) as ApiResult<Data>;

        if (result.ok) {
          toast.success(t(messages.success));
        } else {
          toast.error(t(scheduleErrorKey(result.error, messages.failed)));
        }

        return result;
      } finally {
        setIsRunning(false);
      }
    },
    [t],
  );

  return { run, isRunning };
};

export const useScheduleTemplates = (enabled = true) => {
  const { response, isLoading, error, reFetch } = usePromise(() => DansshipAPI.scheduleTemplatesAdmin.list(), enabled);

  return {
    /** Null until they load. */
    templates: response?.ok ? response.data : null,
    isLoading,
    hasFailed: Boolean(error || (response && !response.ok)),
    reFetch,
  };
};

/** Holidays and marked dates between two days (yyyy-MM-dd), both included. */
export const useSpecialDays = (from: string, to: string) => {
  const { response, isLoading, error, reFetch } = usePromise(
    () => DansshipAPI.scheduleTemplatesAdmin.getSpecialDays(from, to),
    true,
    [from, to],
  );

  return {
    specialDays: response?.ok ? response.data : null,
    isLoading,
    hasFailed: Boolean(error || (response && !response.ok)),
    reFetch,
  };
};
