import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useParams, useSearchParams } from 'react-router';

import { Section } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { ParticipantSignupForm } from '@components/modules/event-participation';
import { PreviewBanner } from '@components/modules/eventos';
import { FEATURE_FLAG, SecurityGuard, useAuth, useOrPermissions } from '@contexts';
import { DansshipAPI, participationErrorMessage, type EventLanding } from '@core/api';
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
        <p className='text-muted-foreground'>
          {participationErrorMessage(response?.error, t, 'eventos:landing.notFound')}
        </p>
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
 * Signed out on a «Registro simple» type: the same form as a guest purchase (ADR-062, addendum
 * 2026-12-09). The form comes from the guest route, without anything of an account.
 */
function GuestSignupPage({ slug, typeId, landing }: { slug: string; typeId: string; landing: EventLanding }) {
  const { t } = useTranslation();
  const { response, isLoading } = usePromise(
    () => DansshipAPI.guestCheckout.getForm(slug, typeId),
    Boolean(slug && typeId),
    [slug, typeId],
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
        <p className='text-muted-foreground'>
          {participationErrorMessage(response?.error, t, 'eventos:landing.notFound')}
        </p>
      </Section>
    );
  }

  return (
    <Section navbarPadding className='pb-10'>
      <div className='mx-auto grid max-w-2xl gap-5'>
        <ParticipantSignupForm form={form} landing={landing} guest />
      </div>
    </Section>
  );
}

/**
 * Signed out on a direct link to a type's form, or from the type's button on the event page. A type with
 * «Registro simple» is bought here as a guest; any other type asks to sign in.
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

  if (type && !type.requires_account && response?.ok) {
    return <GuestSignupPage slug={slug} typeId={type.id} landing={response.data} />;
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
