import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { AdminPageLayout } from '@components/layouts';
import { InvoicesPanel, InvoicingPaymentsPanel } from '@components/modules';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { PageURLS } from '@core/constants';
import { PERMISSION } from '@core/permissions';

const PAYMENTS_TAB = 'payments';
const INVOICES_TAB = 'invoices';
const ACTIVE_TAB = 'data-[state=active]:bg-primary/20 data-[state=active]:text-primary';

function InvoicingPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === INVOICES_TAB ? INVOICES_TAB : PAYMENTS_TAB;

  return (
    <AdminPageLayout
      title={t('admin:invoicing.title')}
      subtitle={t('admin:invoicing.subtitle')}
      dataComponent='InvoicingPage'
    >
      <Tabs
        value={activeTab}
        onValueChange={value => setSearchParams(value === PAYMENTS_TAB ? {} : { tab: value }, { replace: true })}
      >
        <TabsList className='mb-4 h-auto border border-gray-200 bg-white p-1 shadow-sm'>
          <TabsTrigger value={PAYMENTS_TAB} className={ACTIVE_TAB}>
            {t('admin:invoicing.tabs.payments')}
          </TabsTrigger>
          <TabsTrigger value={INVOICES_TAB} className={ACTIVE_TAB}>
            {t('admin:invoicing.tabs.invoices')}
          </TabsTrigger>
        </TabsList>
        <TabsContent value={PAYMENTS_TAB}>{activeTab === PAYMENTS_TAB ? <InvoicingPaymentsPanel /> : null}</TabsContent>
        <TabsContent value={INVOICES_TAB}>{activeTab === INVOICES_TAB ? <InvoicesPanel /> : null}</TabsContent>
      </Tabs>
    </AdminPageLayout>
  );
}

export const SecureAdminInvoicingPage = SecurityGuard(InvoicingPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  andPermissions: [PERMISSION.ELECTRONIC_INVOICE_MANAGE],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
