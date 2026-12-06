import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useParams, useSearchParams } from 'react-router';

import { Section } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { ParticipantSignupForm } from '@components/modules/event-participation';
import { PreviewBanner } from '@components/modules/eventos';
import { FEATURE_FLAG, SecurityGuard, useAuth, useOrPermissions } from '@contexts';
import { DansshipAPI } from '@core/api';
import { PageURLS } from '@core/constants';
import { AdminPermissions } from '@core/permissions';
import { usePromise } from '@hooks';

function EventoInscripcionPage() {
  const { t } = useTranslation();
  const { slug = '', typeId = '' } = useParams();
  const [params] = useSearchParams();
  const canPreview = useOrPermissions(AdminPermissions.eventos);
  // The admin's "Previsualizar": a draft too; nothing is saved or paid.
  const preview = params.get('preview') === '1' && canPreview;
  const { response, isLoading } = usePromise(
    () => DansshipAPI.participation.getForm(typeId, preview),
    Boolean(typeId),
    [typeId, preview],
  );
  const { response: landingResponse } = usePromise(
    () => (preview ? DansshipAPI.eventosAdmin.preview(slug) : DansshipAPI.eventos.getBySlug(slug)),
    Boolean(slug),
    [slug, preview],
  );
  const form = response?.data;

  if (isLoading && !response) {
    return (
      <Section navbarPadding>
        <SpinnerLoader />
      </Section>
    );
  }

  if (!form) {
    return (
      <Section navbarPadding>
        <p className='text-muted-foreground'>{t('eventos:landing.notFound')}</p>
      </Section>
    );
  }

  // Act types: her individual signup does not close the form; she may still sign up a group or pair.
  if (form.my_signup_id && !preview && !form.allows_multiple_acts) {
    return <Navigate to={PageURLS.profile.signup(form.my_signup_id)} replace />;
  }

  return (
    <Section navbarPadding className='pb-10'>
      <div className='mx-auto grid max-w-2xl gap-5'>
        {preview ? <PreviewBanner /> : null}
        <ParticipantSignupForm form={form} landing={landingResponse?.data ?? null} preview={preview} />
      </div>
    </Section>
  );
}

/**
 * Signed out on a direct link to a type's form: the same as the type's button on the event page.
 * A type with "Registro simple" opens the simple registration there; any other type asks to sign in.
 */
export function SignedOutSignupRedirect() {
  const { slug = '', typeId = '' } = useParams();
  const location = useLocation();
  const { response, isLoading, error } = usePromise(() => DansshipAPI.eventos.getBySlug(slug), Boolean(slug), [slug]);

  if (isLoading || (slug && response === null && !error)) {
    return (
      <Section navbarPadding>
        <SpinnerLoader />
      </Section>
    );
  }

  const type = response?.ok ? response.data.participation?.types.find(item => item.id === typeId) : undefined;

  if (type && !type.requires_account) {
    return <Navigate to={PageURLS.eventoLanding(slug)} state={{ simpleSignupTypeId: type.id }} replace />;
  }

  return <Navigate to={PageURLS.auth.login} state={{ from: location }} />;
}

const GuardedEventoInscripcionPage = SecurityGuard(EventoInscripcionPage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled, FEATURE_FLAG.isTalleresPageEnabled],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});

/** Only a known signed-out visitor takes the redirect; everything else (session, onboarding) stays with the guard. */
function EventoInscripcionEntry() {
  const { ready, sessionStatus } = useAuth();

  if (ready && sessionStatus === 'anonymous') {
    return <SignedOutSignupRedirect />;
  }

  return <GuardedEventoInscripcionPage />;
}

export const SecureEventoInscripcionPage = SecurityGuard(EventoInscripcionEntry, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled, FEATURE_FLAG.isTalleresPageEnabled],
});
