import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { SectionHeading } from '@components/containers';
import {
  AchievementsPanel,
  ChallengesPanel,
  LostRhythmPanel,
  MedalTypesPanel,
  RedemptionsPanel,
  RewardsSettingsForm,
} from '@components/modules';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { PageURLS } from '@core/constants';
import { AdminPermissions } from '@core/permissions';

const TABS = ['redemptions', 'lostRhythm', 'challenges', 'achievements', 'medalTypes', 'settings'] as const;

function AdminRewardsPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.find(item => item === searchParams.get('tab')) ?? 'redemptions';

  return (
    <div className='mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)] px-4 py-8 pt-20'>
      <SectionHeading className='mb-6' title={t('rewards:admin.title')} />

      <Tabs
        value={tab}
        onValueChange={value => setSearchParams(value === 'redemptions' ? {} : { tab: value }, { replace: true })}
      >
        <TabsList className='mb-4 max-w-full justify-start overflow-x-auto overflow-y-hidden border border-gray-200 bg-white shadow-sm'>
          {TABS.map(item => (
            <TabsTrigger key={item} value={item}>
              {t(`rewards:admin.tabs.${item}`)}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value='redemptions'>
          <RedemptionsPanel />
        </TabsContent>
        <TabsContent value='lostRhythm'>
          <LostRhythmPanel />
        </TabsContent>
        <TabsContent value='challenges'>
          <ChallengesPanel />
        </TabsContent>
        <TabsContent value='achievements'>
          <AchievementsPanel />
        </TabsContent>
        <TabsContent value='medalTypes'>
          <MedalTypesPanel />
        </TabsContent>
        <TabsContent value='settings'>
          <RewardsSettingsForm />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export const SecureAdminRewardsPage = SecurityGuard(AdminRewardsPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: AdminPermissions.rewards,
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
