import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { SectionHeading } from '@components/containers';
import { AdminPaymentsPanel, ExpensesPanel, InvoicesPanel } from '@components/modules';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard, usePermissions } from '@contexts';
import { PageURLS } from '@core/constants';
import { AdminPermissions, PERMISSION } from '@core/permissions';

const PAYMENTS_TAB = 'payments';
const INVOICES_TAB = 'invoices';
const EXPENSES_TAB = 'expenses';
const ACTIVE_TAB = 'data-[state=active]:bg-primary/20 data-[state=active]:text-primary';

export function AdminPaymentsPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const canInvoice = usePermissions({ andPermissions: [PERMISSION.ELECTRONIC_INVOICE_MANAGE] });
  const canManageFinance = usePermissions({ andPermissions: [PERMISSION.FINANCE_MANAGE] });
  const tabs = [
    { value: PAYMENTS_TAB, Panel: AdminPaymentsPanel },
    ...(canInvoice ? [{ value: INVOICES_TAB, Panel: InvoicesPanel }] : []),
    ...(canManageFinance ? [{ value: EXPENSES_TAB, Panel: ExpensesPanel }] : []),
  ];
  const active = tabs.find(tab => tab.value === searchParams.get('tab')) ?? tabs[0];
  const subtitle = canManageFinance ? 'pageSubtitleFinance' : canInvoice ? 'pageSubtitleInvoicing' : 'pageSubtitle';

  return (
    <div className='mx-auto max-w-7xl px-4 py-8 pt-20'>
      <SectionHeading title={t('payments:admin.pageTitle')} subtitle={t(`payments:admin.${subtitle}`)} />

      {tabs.length > 1 ? (
        <Tabs
          value={active.value}
          onValueChange={value => setSearchParams(value === PAYMENTS_TAB ? {} : { tab: value }, { replace: true })}
        >
          <TabsList className='mb-4 h-auto max-w-full flex-wrap border border-border bg-background-paper p-1 shadow-sm'>
            {tabs.map(tab => (
              <TabsTrigger key={tab.value} value={tab.value} className={ACTIVE_TAB}>
                {t(`admin:invoicing.tabs.${tab.value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value={active.value}>
            <active.Panel />
          </TabsContent>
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
