import { Button } from 'polpo/components';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';

import { AuthFormLayout } from '@components/layouts';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { PageURLS } from '@core/constants';

/** «Crear cuenta» with the email of a light account: the create-password link was sent (ADR-062). */
function CheckEmailPage() {
  const { t } = useTranslation();
  const { state } = useLocation();
  const email: string = state?.email ?? '';

  return (
    <AuthFormLayout title={t('auth:checkEmail.title')} subtitle={t('auth:checkEmail.subtitle')}>
      <section className='grid gap-4 text-center'>
        <p>
          <Trans i18nKey='auth:checkEmail.sent' values={{ email }} components={{ email: <b /> }} />
        </p>
        <p className='text-sm text-muted-foreground'>{t('auth:checkEmail.help')}</p>
        <Link to={PageURLS.auth.login} viewTransition>
          <Button color='primary' fullWidth>
            {t('auth:checkEmail.goToLogin')}
          </Button>
        </Link>
        <Link to={PageURLS.auth.signup} viewTransition>
          <Button variant='text' color='primary' fullWidth>
            {t('auth:checkEmail.requestAgain')}
          </Button>
        </Link>
      </section>
    </AuthFormLayout>
  );
}

export const SecureCheckEmailPage = SecurityGuard(CheckEmailPage, {
  requiresNoAuth: true,
  featureFlags: [FEATURE_FLAG.areAuthPagesEnabled],
});
