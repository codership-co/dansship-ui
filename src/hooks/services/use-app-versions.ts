import { usePromise } from '../use-promise';

import { DansshipAPI, type AppPlatform } from '@core/api';

/** Versions of the mobile app in use and what is asked of them (admin). */
export const useAppVersions = (platform: AppPlatform) => {
  const { response, isLoading, reFetch } = usePromise(() => DansshipAPI.appVersionsAdmin.get(platform), true, [
    platform,
  ]);

  return {
    policy: response?.ok ? response.data : null,
    failed: Boolean(response && !response.ok),
    isLoading,
    reload: reFetch,
  };
};
