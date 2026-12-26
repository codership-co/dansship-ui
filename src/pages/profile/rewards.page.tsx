import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { Section, SectionHeading } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { RewardsHistoryTab, RewardsRedeemTab, RewardsSummaryTab } from '@components/modules';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { DansshipAPI } from '@core/api';
import { PageURLS } from '@core/constants';
import { usePromise } from '@hooks';

const TABS = ['summary', 'redeem', 'history'] as const;
type RewardsTab = (typeof TABS)[number];

function RewardsPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [personId, setPersonId] = useState<string>();
  const { response, isLoading, reFetch } = usePromise(() => DansshipAPI.rewards.getSummary(personId), true, [personId]);
  const summary = response?.ok ? response.data : null;
  const tab = TABS.find(item => item === searchParams.get('tab')) ?? 'summary';

  const openTab = (next: RewardsTab) =>
    setSearchParams(next === 'summary' ? {} : { tab: next }, { replace: true, preventScrollReset: true });

  return (
    <Section navbarPadding className='pb-8'>
      <SectionHeading
        className='mb-6'
        title={t('rewards:title')}
        subtitle={summary ? t(`rewards:subtitle.${summary.team ? 'team' : 'student'}`) : null}
      />

      <Tabs value={tab} onValueChange={value => openTab(value as RewardsTab)}>
        <TabsList className='mb-4 h-11 w-full border border-gray-200 bg-white shadow-sm sm:w-fit'>
          {TABS.map(item => (
            <TabsTrigger key={item} value={item}>
              {t(`rewards:tabs.${item}`)}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value='summary'>
          {summary ? (
            <RewardsSummaryTab summary={summary} onSelectPerson={setPersonId} onRedeem={() => openTab('redeem')} />
          ) : isLoading || !response ? (
            <div className='grid place-content-center py-12'>
              <SpinnerLoader message={t('rewards:loading')} />
            </div>
          ) : (
            <div className='grid justify-items-center gap-3 py-8'>
              <p className='m-0 text-sm text-muted-foreground'>{t('rewards:loadFailed')}</p>
              <Button type='button' color='primary' variant='outlined' size='small' onClick={() => void reFetch()}>
                {t('rewards:retry')}
              </Button>
            </div>
          )}
        </TabsContent>

        <TabsContent value='redeem'>
          <RewardsRedeemTab
            needsPlan={!summary?.team}
            onFailed={() => void reFetch()}
            onRedeemed={() => {
              void reFetch();
              openTab('history');
            }}
          />
        </TabsContent>

        <TabsContent value='history'>
          <RewardsHistoryTab onChanged={() => void reFetch()} />
        </TabsContent>
      </Tabs>
    </Section>
  );
}

export const SecureRewardsPage = SecurityGuard(RewardsPage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
