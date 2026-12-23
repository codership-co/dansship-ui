import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { SectionHeading } from '@components/containers';
import {
  BenefitWindowsPanel,
  ClassesTab,
  DoorCodePanel,
  PlansTab,
  RoomsTab,
  TwoForOneWeeksPanel,
} from '@components/modules';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard, useOrPermissions } from '@contexts';
import { PageURLS } from '@core/constants';
import { AdminInventoryPagePermissions, AdminPermissions } from '@core/permissions';

const INVENTORY_TABS = ['rooms', 'classes', 'plans', 'promotions', 'doorCode'] as const;
type InventoryTab = (typeof INVENTORY_TABS)[number];

function isInventoryTab(value: string | null): value is InventoryTab {
  return INVENTORY_TABS.includes((value ?? '') as InventoryTab);
}

function AdminInventoryPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const canManageInventory = useOrPermissions(AdminPermissions.inventory);
  const canManageDoorCode = useOrPermissions(AdminPermissions.doorCode);
  const canManageBenefitWindows = useOrPermissions(AdminPermissions.benefitWindows);

  const visibleTabs = useMemo(() => {
    const tabs: Array<InventoryTab> = [];

    if (canManageInventory) {
      tabs.push('rooms', 'classes', 'plans');
    }

    if (canManageBenefitWindows) {
      tabs.push('promotions');
    }

    if (canManageDoorCode) {
      tabs.push('doorCode');
    }

    return tabs;
  }, [canManageBenefitWindows, canManageDoorCode, canManageInventory]);

  const requestedTab = searchParams.get('tab');
  const defaultTab = visibleTabs[0] ?? 'rooms';
  const activeTab: InventoryTab =
    isInventoryTab(requestedTab) && visibleTabs.includes(requestedTab) ? requestedTab : defaultTab;

  const setActiveTab = (tab: string) => {
    if (!isInventoryTab(tab) || !visibleTabs.includes(tab)) {
      return;
    }

    setSearchParams(
      previous => {
        const next = new URLSearchParams(previous);

        if (tab === defaultTab) {
          next.delete('tab');
        } else {
          next.set('tab', tab);
        }

        return next;
      },
      { replace: true },
    );
  };

  return (
    <div className='mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)] px-4 py-8 pt-20'>
      <SectionHeading title={t('admin:inventory.title')} subtitle={t('admin:inventory.subtitle')} />

      <Tabs value={activeTab} onValueChange={setActiveTab} className='w-full'>
        <TabsList className='mb-4 max-w-full justify-start overflow-x-auto overflow-y-hidden bg-white border border-gray-200 shadow-sm'>
          {canManageInventory ? (
            <>
              <TabsTrigger value='rooms'>{t('admin:inventory.tabs.rooms')}</TabsTrigger>
              <TabsTrigger value='classes'>{t('admin:inventory.tabs.classCatalog')}</TabsTrigger>
              <TabsTrigger value='plans'>{t('admin:inventory.tabs.plans')}</TabsTrigger>
            </>
          ) : null}
          {canManageBenefitWindows ? (
            <TabsTrigger value='promotions'>{t('admin:inventory.tabs.promotions')}</TabsTrigger>
          ) : null}
          {canManageDoorCode ? <TabsTrigger value='doorCode'>{t('admin:inventory.tabs.doorCode')}</TabsTrigger> : null}
        </TabsList>

        {canManageInventory ? (
          <>
            <TabsContent value='rooms' className='bg-white p-6 rounded-lg shadow-sm border border-gray-100'>
              <RoomsTab />
            </TabsContent>
            <TabsContent value='classes' className='bg-white p-6 rounded-lg shadow-sm border border-gray-100'>
              <ClassesTab />
            </TabsContent>
            <TabsContent value='plans' className='bg-white p-6 rounded-lg shadow-sm border border-gray-100'>
              <PlansTab />
            </TabsContent>
          </>
        ) : null}

        {canManageBenefitWindows ? (
          <TabsContent value='promotions' className='bg-white p-6 rounded-lg shadow-sm border border-gray-100'>
            <BenefitWindowsPanel />
            <TwoForOneWeeksPanel />
          </TabsContent>
        ) : null}

        {canManageDoorCode ? (
          <TabsContent value='doorCode' className='bg-white p-6 rounded-lg shadow-sm border border-gray-100'>
            <DoorCodePanel />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}

export const SecureAdminInventoryPage = SecurityGuard(AdminInventoryPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: AdminInventoryPagePermissions,
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
