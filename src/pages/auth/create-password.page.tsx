import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { CreatePasswordForm } from '@components/forms';
import { AuthFormLayout } from '@components/layouts';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';

/** Opened from the "create your password" email of a light account (ADR-062). */
function CreatePasswordPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();

  return (
    <AuthFormLayout title={t('auth:createPassword.title')} subtitle={t('auth:createPassword.subtitle')}>
      <CreatePasswordForm token={searchParams.get('token') ?? ''} />
    </AuthFormLayout>
  );
}

// Open while signed in too: the simple registration session may still be there when the link is opened.
export const SecureCreatePasswordPage = SecurityGuard(CreatePasswordPage, {
  featureFlags: [FEATURE_FLAG.areAuthPagesEnabled],
});
