import { Button } from 'polpo/components';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { AdminPageLayout } from '@components/layouts';
import {
  MonthCutsPanel,
  PaymentAssignmentsPanel,
  PayrollAdjustmentsPanel,
  PayrollLedger,
  PendingCuentasPanel,
} from '@components/modules';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard, useOrPermissions } from '@contexts';
import { PageURLS } from '@core/constants';
import { PERMISSION } from '@core/permissions';

const PAYMENTS_TAB = 'payments';
const PENDING_TAB = 'pending';
const ASSIGNMENTS_TAB = 'assignments';
const ADJUSTMENTS_TAB = 'adjustments';
const CUTS_TAB = 'cuts';
const ACTIVE_TAB = 'data-[state=active]:bg-primary/20 data-[state=active]:text-primary';

function PayrollPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const canReadPayroll = useOrPermissions([PERMISSION.PAYROLL_READ]);
  const canManagePayRate = useOrPermissions([PERMISSION.INSTRUCTOR_PAY_RATE_MANAGE]);
  const canManageAdjustments = useOrPermissions([PERMISSION.PAYROLL_ADJUSTMENTS_MANAGE]);
  const [openCreate, setOpenCreate] = useState<(() => void) | null>(null);
  const registerCreate = useCallback((open: () => void) => {
    setOpenCreate(() => open);
  }, []);

  const availableTabs = [
    ...(canReadPayroll ? [PAYMENTS_TAB, PENDING_TAB] : []),
    ...(canManagePayRate ? [ASSIGNMENTS_TAB] : []),
    ...(canManageAdjustments ? [ADJUSTMENTS_TAB, CUTS_TAB] : []),
  ];
  const requestedTab = searchParams.get('tab') ?? PAYMENTS_TAB;
  const activeTab = availableTabs.includes(requestedTab) ? requestedTab : (availableTabs[0] ?? PAYMENTS_TAB);

  return (
    <AdminPageLayout
      title={t('admin:payroll.title')}
      subtitle={t('admin:payroll.subtitle')}
      dataComponent='PayrollPage'
    >
      {/* Without a zero minimum, the row of tabs widens the whole page on phones. */}
      <div className='grid grid-cols-[minmax(0,1fr)]'>
        <Tabs
          value={activeTab}
          onValueChange={value =>
            setSearchParams(value === PAYMENTS_TAB ? {} : { tab: value }, {
              replace: true,
            })
          }
        >
          <TabsList className='mb-4 h-auto max-w-full flex-nowrap justify-start gap-1 overflow-x-auto border border-gray-200 bg-white p-1 shadow-sm [&_[data-slot=tabs-trigger]]:flex-none'>
            {canReadPayroll ? (
              <TabsTrigger value={PAYMENTS_TAB} className={ACTIVE_TAB}>
                {t('admin:payroll.tabs.payments')}
              </TabsTrigger>
            ) : null}
            {canReadPayroll ? (
              <TabsTrigger value={PENDING_TAB} className={ACTIVE_TAB}>
                {t('admin:payroll.tabs.pending')}
              </TabsTrigger>
            ) : null}
            {canManagePayRate ? (
              <TabsTrigger value={ASSIGNMENTS_TAB} className={ACTIVE_TAB}>
                {t('admin:payroll.tabs.assignments')}
              </TabsTrigger>
            ) : null}
            {canManageAdjustments ? (
              <TabsTrigger value={ADJUSTMENTS_TAB} className={ACTIVE_TAB}>
                {t('admin:payroll.tabs.adjustments')}
              </TabsTrigger>
            ) : null}
            {canManageAdjustments ? (
              <TabsTrigger value={CUTS_TAB} className={ACTIVE_TAB}>
                {t('admin:payroll.tabs.cuts')}
              </TabsTrigger>
            ) : null}
          </TabsList>

          {canReadPayroll ? (
            <TabsContent value={PAYMENTS_TAB}>{activeTab === PAYMENTS_TAB ? <PayrollLedger /> : null}</TabsContent>
          ) : null}

          {canReadPayroll ? (
            <TabsContent value={PENDING_TAB}>{activeTab === PENDING_TAB ? <PendingCuentasPanel /> : null}</TabsContent>
          ) : null}

          {canManagePayRate ? (
            <TabsContent value={ASSIGNMENTS_TAB}>
              {activeTab === ASSIGNMENTS_TAB ? (
                <div className='grid gap-4'>
                  <div className='flex flex-wrap items-center justify-between gap-3'>
                    <p className='m-0 text-sm text-muted-foreground'>{t('admin:payroll.assignmentsSubtitle')}</p>
                    <Button
                      color='primary'
                      variant='solid'
                      type='button'
                      onClick={() => openCreate?.()}
                      disabled={!openCreate}
                    >
                      {t('admin:paymentAssignments.create')}
                    </Button>
                  </div>
                  <PaymentAssignmentsPanel onReady={registerCreate} />
                </div>
              ) : null}
            </TabsContent>
          ) : null}

          {canManageAdjustments ? (
            <TabsContent value={ADJUSTMENTS_TAB}>
              {activeTab === ADJUSTMENTS_TAB ? (
                <PayrollAdjustmentsPanel
                  onOpenAssignments={() => setSearchParams({ tab: ASSIGNMENTS_TAB }, { replace: true })}
                />
              ) : null}
            </TabsContent>
          ) : null}

          {canManageAdjustments ? (
            <TabsContent value={CUTS_TAB}>{activeTab === CUTS_TAB ? <MonthCutsPanel /> : null}</TabsContent>
          ) : null}
        </Tabs>
      </div>
    </AdminPageLayout>
  );
}

export const SecureAdminPayrollPage = SecurityGuard(PayrollPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: [
    PERMISSION.PAYROLL_READ,
    PERMISSION.INSTRUCTOR_PAY_RATE_MANAGE,
    PERMISSION.PAYROLL_ADJUSTMENTS_MANAGE,
  ],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
