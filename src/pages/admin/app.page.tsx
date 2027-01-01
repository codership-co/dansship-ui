import { useTranslation } from 'react-i18next';

import { SectionHeading } from '@components/containers';
import { AppVersionCard } from '@components/modules';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { PageURLS } from '@core/constants';
import { AdminPermissions } from '@core/permissions';

function AdminAppPage() {
  const { t } = useTranslation();

  return (
    <div className='mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)] px-4 py-8 pt-20'>
      <SectionHeading className='mb-6' title={t('nav:adminMenu.app')} />
      <AppVersionCard />
    </div>
  );
}

export const SecureAdminAppPage = SecurityGuard(AdminAppPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: AdminPermissions.mobileApp,
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
