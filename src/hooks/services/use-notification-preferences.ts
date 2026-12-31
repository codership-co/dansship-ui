import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { usePromise } from '../use-promise';

import { DansshipAPI, type NotificationPreference } from '@core/api';

/** The person's own choice of the notices that can be turned off (ADR-084). */
export function useNotificationPreferences() {
  const { t, i18n } = useTranslation();
  const { response, error, isLoading, reFetch } = usePromise(() => DansshipAPI.notifications.getMyPreferences());
  // What the person just chose, on top of the list loaded at first.
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const [savingType, setSavingType] = useState<string | null>(null);

  const save = async (preference: NotificationPreference) => {
    const { type, enabled } = preference;

    setChosen(current => ({ ...current, [type]: enabled }));
    setSavingType(type);

    const saved = await DansshipAPI.notifications
      .updateMyPreference(preference)
      .then(({ ok }) => ok)
      .catch(() => false);

    setSavingType(null);

    if (saved) {
      toast.success(t(`profile:emailPreferences.${enabled ? 'turnedOn' : 'turnedOff'}`));

      return;
    }

    setChosen(current => ({ ...current, [type]: !enabled }));
    toast.error(t('profile:emailPreferences.saveFailed'));
  };

  return {
    // A notice this version has no copy for is not shown.
    preferences: (response?.data ?? [])
      .filter(({ type }) => i18n.exists(`profile:emailPreferences.types.${type}.title`))
      .map(({ type, enabled }) => ({ type, enabled: chosen[type] ?? enabled })),
    hasLoaded: Boolean(response?.ok),
    hasFailed: !isLoading && (Boolean(error) || response?.ok === false),
    savingType,
    save,
    retry: () => void reFetch().catch(() => undefined),
  };
}

export type NotificationPreferencesState = ReturnType<typeof useNotificationPreferences>;
