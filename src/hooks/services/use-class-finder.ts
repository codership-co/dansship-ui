import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { RESUME_REVALIDATE, usePromise } from '../use-promise';

import { DansshipAPI } from '@core/api';
import { LabeledFinderGroup } from '@helpers';

/** Classes a person can look for, by type, with their next date and usual days (ADR-080). */
export const useClassFinder = () => {
  const { t } = useTranslation();
  const { response, error } = usePromise(() => DansshipAPI.schedules.getClassFinder(), true, [], RESUME_REVALIDATE);
  const groups = useMemo<Array<LabeledFinderGroup>>(
    () => (response?.data?.groups ?? []).map(group => ({ ...group, name: group.name ?? t('classes:finder.other') })),
    [response, t],
  );

  return { groups, isReady: response !== null || error !== null };
};
