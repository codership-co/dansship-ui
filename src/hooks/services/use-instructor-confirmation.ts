import { usePromise } from '../use-promise';

import { DansshipAPI } from '@core/api';

/** General rule of the instructor daily WhatsApp confirmation. */
export const useInstructorConfirmationSettings = (enabled = true) => {
  const { response, isLoading, reFetch } = usePromise(
    () => DansshipAPI.instructorConfirmationAdmin.getSettings(),
    enabled,
  );

  return {
    settings: response?.ok ? response.data : null,
    error: response && !response.ok ? response.error : null,
    isLoading,
    reload: reFetch,
  };
};

/** One instructor's exceptions (Vista 360). */
export const useInstructorConfirmationRules = (instructorProfileId: string | undefined, enabled = true) => {
  const { response, isLoading, reFetch } = usePromise(
    () => DansshipAPI.instructorConfirmationAdmin.getRules(instructorProfileId ?? ''),
    enabled && Boolean(instructorProfileId),
    [instructorProfileId],
  );

  return {
    data: response?.ok ? response.data : null,
    error: response && !response.ok ? response.error : null,
    isLoading,
    reload: reFetch,
  };
};
