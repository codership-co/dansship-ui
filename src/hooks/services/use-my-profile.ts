import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { usePromise } from '../use-promise';

import { useAuth } from '@contexts';
import { DansshipAPI, type GoalPayload } from '@core/api';
import { ageInColombia, parseCalendarDay, toGoalPayload } from '@helpers';

/** The signed-in person's own data, as «Mi perfil» shows and edits it. */
export function useMyProfile() {
  const { t } = useTranslation();
  const { response, isLoading, reFetch } = usePromise(() => DansshipAPI.auth.getSelfProfile());
  const [isSavingGoal, setIsSavingGoal] = useState(false);

  const chooseGoal = async (goal: GoalPayload): Promise<boolean> => {
    setIsSavingGoal(true);

    const saved = await DansshipAPI.goals
      .chooseMine(toGoalPayload(goal)!)
      .then(({ ok }) => ok)
      .catch(() => false);

    if (saved) {
      await reFetch().catch(() => undefined);
      toast.success(t('profile:goal.saved'));
    } else {
      toast.error(t('profile:goal.saveFailed'));
    }

    setIsSavingGoal(false);

    return saved;
  };

  return {
    profile: response?.ok ? response.data : null,
    isLoading: isLoading || !response,
    reFetch,
    chooseGoal,
    isSavingGoal,
  };
}

/** Whether the person can have minors in their care: an adult with their own account (ADR-055). */
export function useCanHaveFamily() {
  const { user } = useAuth();
  const isCandidate = Boolean(user?.managedUsersEnabled) && !user?.isManaged && Boolean(user?.birthDate);
  const { response, error } = usePromise(() => DansshipAPI.auth.getAgePolicy(), isCandidate);
  const birthDate = parseCalendarDay(user?.birthDate);
  const age = birthDate ? ageInColombia(birthDate) : null;
  const adultFrom = response?.data?.guardian_contact_required_before_age ?? 18;

  return {
    canHaveFamily: isCandidate && age !== null && age >= adultFrom,
    isLoading: isCandidate && !response && !error,
  };
}
