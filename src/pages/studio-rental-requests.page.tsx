import { Button } from 'polpo/components';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { SectionHeading } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { isPastRental, RentalCard, sortByFirstDate, useRentalActions } from '@components/modules/studio-rental';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { DansshipAPI } from '@core/api';
import { PageURLS } from '@core/constants';
import { usePromise } from '@hooks';

const TABS = ['next', 'history'] as const;

function StudioRentalRequestsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [tab, setTab] = useState<string>('next');
  const { response, isLoading, error, reFetch } = usePromise(() => DansshipAPI.studioRental.getMyBookings());
  const { pay, cancel, dialogs } = useRentalActions(() => void reFetch());
  const rentals = response?.data;

  const byTab = useMemo(
    () => ({
      next: sortByFirstDate((rentals ?? []).filter(rental => !isPastRental(rental))),
      history: sortByFirstDate((rentals ?? []).filter(isPastRental), true),
    }),
    [rentals],
  );

  const goToRooms = () => navigate(PageURLS.studioRentalBrowse, { viewTransition: true });

  return (
    <div className='mx-auto max-w-5xl px-4 pt-28 pb-10'>
      <div className='mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3'>
        <SectionHeading
          className='mb-0'
          title={t('studioRental:mine.title')}
          subtitle={t('studioRental:mine.subtitle')}
        />
        <Button type='button' color='primary' variant='solid' className='min-h-11' onClick={goToRooms}>
          {t('studioRental:mine.rentSpace')}
        </Button>
      </div>

      {!rentals && (isLoading || (!response && !error)) ? (
        <SpinnerLoader message={t('studioRental:mine.loading')} />
      ) : !rentals ? (
        <p role='alert' className='text-sm text-alert-800'>
          {t('studioRental:mine.loadError')}
        </p>
      ) : (
        <Tabs value={tab} onValueChange={setTab} className='gap-5'>
          <TabsList aria-label={t('studioRental:mine.title')} className='h-auto!'>
            {TABS.map(name => (
              <TabsTrigger key={name} value={name} className='min-h-11 px-4'>
                {t(`studioRental:mine.${name}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          {TABS.map(name => (
            <TabsContent key={name} value={name} className='grid gap-4'>
              {byTab[name].map(rental => (
                <RentalCard
                  key={rental.id}
                  rental={rental}
                  onPay={() => pay(rental)}
                  onOpen={() => navigate(PageURLS.studioRentalDetail(rental.id), { viewTransition: true })}
                  onCancel={() => cancel(rental)}
                />
              ))}
              {byTab[name].length === 0 ? (
                <div className='grid justify-items-center gap-2.5 rounded-2xl border border-border bg-white px-6 py-12 text-center'>
                  <h3 className='m-0 font-main text-lg font-semibold'>
                    {t(`studioRental:mine.${name === 'next' ? 'emptyNext' : 'emptyHistory'}`)}
                  </h3>
                  <p className='m-0 max-w-[44ch] text-sm text-muted-foreground'>{t('studioRental:mine.emptyHint')}</p>
                  <Button type='button' color='primary' variant='outlined' className='min-h-11' onClick={goToRooms}>
                    {t('studioRental:mine.seeRooms')}
                  </Button>
                </div>
              ) : null}
            </TabsContent>
          ))}
        </Tabs>
      )}
      {dialogs}
    </div>
  );
}

export const SecureStudioRentalRequestsPage = SecurityGuard(StudioRentalRequestsPage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled, FEATURE_FLAG.isStudioRentalRequestsPageEnabled],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
