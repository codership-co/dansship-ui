import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { SectionHeading } from '@components/containers';
import { AdminPaymentsPanel, InvoicesPanel } from '@components/modules';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard, usePermissions } from '@contexts';
import { PageURLS } from '@core/constants';
import { AdminPermissions, PERMISSION } from '@core/permissions';

const PAYMENTS_TAB = 'payments';
const INVOICES_TAB = 'invoices';
const ACTIVE_TAB = 'data-[state=active]:bg-primary/20 data-[state=active]:text-primary';

export function AdminPaymentsPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const canInvoice = usePermissions({ andPermissions: [PERMISSION.ELECTRONIC_INVOICE_MANAGE] });
  const activeTab = canInvoice && searchParams.get('tab') === INVOICES_TAB ? INVOICES_TAB : PAYMENTS_TAB;

  return (
    <div className='mx-auto max-w-7xl px-4 py-8 pt-20'>
      <SectionHeading
        title={t('payments:admin.pageTitle')}
        subtitle={t(canInvoice ? 'payments:admin.pageSubtitleInvoicing' : 'payments:admin.pageSubtitle')}
      />

      {canInvoice ? (
        <Tabs
          value={activeTab}
          onValueChange={value => setSearchParams(value === PAYMENTS_TAB ? {} : { tab: value }, { replace: true })}
        >
          <TabsList className='mb-4 h-auto border border-border bg-background-paper p-1 shadow-sm'>
            <TabsTrigger value={PAYMENTS_TAB} className={ACTIVE_TAB}>
              {t('admin:invoicing.tabs.payments')}
            </TabsTrigger>
            <TabsTrigger value={INVOICES_TAB} className={ACTIVE_TAB}>
              {t('admin:invoicing.tabs.invoices')}
            </TabsTrigger>
          </TabsList>
          <TabsContent value={PAYMENTS_TAB}>{activeTab === PAYMENTS_TAB ? <AdminPaymentsPanel /> : null}</TabsContent>
          <TabsContent value={INVOICES_TAB}>{activeTab === INVOICES_TAB ? <InvoicesPanel /> : null}</TabsContent>
        </Tabs>
      ) : (
        <AdminPaymentsPanel />
      )}
    </div>
  );
}

export const SecureAdminPaymentsPage = SecurityGuard(AdminPaymentsPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: AdminPermissions.payments,
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
