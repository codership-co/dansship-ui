import { useTranslation } from 'react-i18next';
import { LuArrowLeft } from 'react-icons/lu';
import { Link, Navigate } from 'react-router';

import { Section } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { FamilySection } from '@components/modules';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { PageURLS } from '@core/constants';
import { useCanHaveFamily } from '@hooks';

function FamilyPage() {
  const { t } = useTranslation();
  const { canHaveFamily, isLoading } = useCanHaveFamily();

  if (isLoading) {
    return (
      <Section navbarPadding>
        <SpinnerLoader />
      </Section>
    );
  }

  if (!canHaveFamily) {
    return <Navigate to={PageURLS.profile.root} replace />;
  }

  return (
    <Section navbarPadding className='pb-12'>
      <Link
        to={PageURLS.profile.root}
        viewTransition
        className='mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary'
      >
        <LuArrowLeft aria-hidden className='size-4' />
        {t('family:toProfile')}
      </Link>
      <FamilySection />
    </Section>
  );
}

export const SecureFamilyPage = SecurityGuard(FamilyPage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled, FEATURE_FLAG.isProfilePageEnabled],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
