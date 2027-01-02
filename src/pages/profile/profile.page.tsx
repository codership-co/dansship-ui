import { useTranslation } from 'react-i18next';

import {
  DangerZone,
  monthAndYear,
  NextMedalCard,
  ProfileAccessList,
  ProfileAccount,
  ProfileHero,
  ProfileReminder,
} from '@components/modules';
import { FEATURE_FLAG, SecurityGuard, useAuth } from '@contexts';
import { DansshipAPI } from '@core/api';
import { PageURLS } from '@core/constants';
import { toColombiaDateKey } from '@helpers';
import { useMyProfile, usePromise } from '@hooks';

function ProfilePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { profile, isLoading, reFetch, chooseGoal, isSavingGoal } = useMyProfile();
  const { response: rewardsResponse, error: rewardsError } = usePromise(() => DansshipAPI.rewards.getSummary());

  if (!user) {
    return <div className='text-center py-12'>{t('profile:notFound')}</div>;
  }

  const rewards = rewardsResponse?.data ?? (rewardsResponse || rewardsError ? null : undefined);
  const teamSince = rewards?.team?.team_since;
  const since = teamSince
    ? t('profile:teamSince', { date: monthAndYear(teamSince) })
    : t('profile:since', { date: monthAndYear(toColombiaDateKey(user.joinDate)) });

  return (
    <main className='min-h-dvh pb-14'>
      <ProfileHero
        since={since}
        goal={profile ? (profile.goal ?? null) : undefined}
        isSavingGoal={isSavingGoal}
        onChooseGoal={chooseGoal}
      />
      <div className='relative mx-auto -mt-16 grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-7 px-4'>
        <NextMedalCard summary={rewards} />
        <ProfileReminder />
        <div className='grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-2 lg:gap-10'>
          <ProfileAccessList />
          <div className='grid grid-cols-[minmax(0,1fr)] content-start gap-8'>
            <ProfileAccount profile={profile} isLoading={isLoading} onChanged={reFetch} />
            <DangerZone />
          </div>
        </div>
      </div>
    </main>
  );
}

export const SecureProfilePage = SecurityGuard(ProfilePage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled, FEATURE_FLAG.isProfilePageEnabled],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
