import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { SectionHeading } from '@components/containers';
import { AvailabilityPanel, InternalUsesPanel, PricesPanel, RentalsPanel } from '@components/modules';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { PageURLS } from '@core/constants';
import { AdminPermissions } from '@core/permissions';

const TABS = [
  { value: 'rentals', label: 'rentals' },
  { value: 'blocks', label: 'blocks' },
  { value: 'pricing', label: 'pricing' },
  { value: 'reserved-use', label: 'reservedUse' },
];

function AdminStudioRentalPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.find(({ value }) => value === searchParams.get('tab'))?.value ?? 'rentals';

  const openTab = (value: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', value);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className='mx-auto max-w-7xl px-4 pt-28 pb-10'>
      <SectionHeading
        className='mb-6'
        title={t('studioRental:admin.title')}
        subtitle={t('studioRental:admin.subtitle')}
      />
      <Tabs value={tab} onValueChange={openTab} className='w-full'>
        <TabsList className='mb-4 h-auto! max-w-full justify-start overflow-x-auto overflow-y-hidden'>
          {TABS.map(({ value, label }) => (
            <TabsTrigger key={value} value={value} className='min-h-11 flex-none px-3.5'>
              {t(`studioRental:admin.tabs.${label}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value='rentals'>
          <RentalsPanel />
        </TabsContent>
        <TabsContent value='blocks'>
          <AvailabilityPanel onSeePrices={() => openTab('pricing')} />
        </TabsContent>
        <TabsContent value='pricing'>
          <PricesPanel />
        </TabsContent>
        <TabsContent value='reserved-use'>
          <InternalUsesPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export const SecureAdminStudioRentalPage = SecurityGuard(AdminStudioRentalPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: AdminPermissions.studioRental,
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
