import { Button } from 'polpo/components';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuInfo } from 'react-icons/lu';
import { Link, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';

import { EventNote } from './event-note';
import { EventPhaseBadge } from './event-phase-badge';
import { EventoCheckoutModal } from './evento-checkout-modal';
import { landingHasInstallmentAmounts, paymentNotice } from './installment-notice';
import { PreviewBanner } from './preview-banner';
import { sessionSummaryText } from './session-summary';
import { SignupCheckoutModal } from './signup-checkout-modal';
import { SimpleRegistrationDialog, type SimpleRegistrationOutcome } from './simple-registration-dialog';

import { SpinnerLoader } from '@components/loaders';
import { ParticipantTypeCard } from '@components/modules/event-participation';
import { Badge } from '@components/ui';
import { useAuth, useOrPermissions } from '@contexts';
import {
  DansshipAPI,
  DansshipAPIError,
  isClosedPhase,
  type EventLanding,
  type LandingParticipantType,
  type LandingPriceRow,
  type SimplePersonInput,
} from '@core/api';
import { PageURLS } from '@core/constants';
import { AdminPermissions } from '@core/permissions';
import { consumePendingEventoCheckoutIntent, formatPrice, setPendingEventoCheckoutIntent } from '@helpers';
import { usePromise } from '@hooks';

function LandingHero({ landing, showCapacity }: { landing: EventLanding; showCapacity: boolean }) {
  const { t } = useTranslation();

  return (
    <div className='grid gap-4'>
      {landing.image_url ? (
        <div className='grid place-items-center'>
          <img
            src={landing.image_url}
            alt=''
            className='max-h-[min(22rem,50vh)] w-auto max-w-full rounded-2xl object-contain sm:max-h-[min(32rem,70vh)]'
          />
        </div>
      ) : null}
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex flex-wrap gap-2'>
          <Badge variant='outline'>
            {landing.kind === 'combo'
              ? t('eventos:landing.comboBadge')
              : (landing.type_label ?? t('eventos:types.taller'))}
          </Badge>
          {landing.requires_partner ? <Badge variant='outlineTertiary'>{t('eventos:landing.pairBadge')}</Badge> : null}
        </div>
        {isClosedPhase(landing.phase) ? (
          <EventPhaseBadge phase={landing.phase} />
        ) : showCapacity ? (
          <Badge variant={landing.sold_out ? 'destructive' : 'outlineActive'}>
            {landing.sold_out
              ? t('eventos:landing.soldOut')
              : t('eventos:landing.capacity', { remaining: landing.remaining, capacity: landing.capacity })}
          </Badge>
        ) : null}
      </div>
      <div className='grid gap-2'>
        <h1 className='m-0 text-[1.75rem] font-bold leading-tight text-foreground sm:text-3xl'>{landing.name}</h1>
        {landing.description ? (
          <p className='m-0 leading-relaxed text-muted-foreground whitespace-pre-wrap'>{landing.description}</p>
        ) : null}
      </div>
    </div>
  );
}

function EventDetails({ landing, showInstructor }: { landing: EventLanding; showInstructor: boolean }) {
  const { t } = useTranslation();
  const sessionSummary = sessionSummaryText(landing, t);

  return (
    <div className='grid gap-4 rounded-[14px] border bg-white p-4'>
      <dl className='grid grid-cols-3 gap-3'>
        <div className='min-w-0'>
          <dt className='text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground'>
            {t('eventos:landing.date')}
          </dt>
          <dd className='m-0 text-sm font-semibold leading-snug'>{landing.date_label}</dd>
        </div>
        <div className='min-w-0'>
          <dt className='text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground'>
            {t('eventos:landing.schedule')}
          </dt>
          <dd className='m-0 text-sm font-semibold leading-snug'>{landing.schedule_label}</dd>
        </div>
        <div className='min-w-0'>
          <dt className='text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground'>
            {landing.room_name ? t('eventos:landing.room') : t('eventos:landing.place')}
          </dt>
          <dd className='m-0 text-sm font-semibold leading-snug'>{landing.room_name || landing.external_location}</dd>
        </div>
      </dl>
      {sessionSummary ? <p className='m-0 text-sm font-medium'>{sessionSummary}</p> : null}
      {showInstructor ? (
        <div className='flex items-center gap-2.5'>
          <div className='grid size-8 shrink-0 place-content-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary'>
            {landing.instructor?.initials}
          </div>
          <div>
            <p className='m-0 text-sm font-semibold'>{landing.instructor?.name}</p>
            <p className='m-0 text-[10.5px] text-muted-foreground'>{t('eventos:landing.instructor')}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Why a finished or cancelled event takes no signups; a cancelled one adds the team's message. */
function ClosedNote({ landing }: { landing: EventLanding }) {
  const { t } = useTranslation();

  if (landing.phase === 'finished') {
    return (
      <EventNote>
        <b className='font-semibold'>{t('eventos:landing.finishedTitle')}</b>. {t('eventos:landing.finishedText')}
      </EventNote>
    );
  }

  return (
    <EventNote tone='warning'>
      <b className='font-semibold'>{t('eventos:landing.cancelledTitle')}</b>
      {landing.cancellation_message ? (
        <span className='block whitespace-pre-wrap'>{landing.cancellation_message}</span>
      ) : null}
      {landing.viewer_refund_due ? <span className='block'>{t('eventos:landing.refundNotice')}</span> : null}
    </EventNote>
  );
}

function installmentCaption(
  amounts: Array<string | number>,
  t: (key: string, options?: Record<string, unknown>) => string,
) {
  const values = amounts.map(amount => Number(amount));
  const same = values.every(value => value === values[0]);

  if (same) {
    return t('eventos:landing.equalInstallments', {
      count: values.length,
      price: formatPrice(values[0], 'COP'),
    });
  }

  return values.map(value => formatPrice(value, 'COP')).join(' · ');
}

function PriceBlock({ landing, rows }: { landing: EventLanding; rows: Array<LandingPriceRow> }) {
  const { t } = useTranslation();

  return (
    <div className='grid gap-3 rounded-[14px] border bg-white p-4'>
      <h2 className='m-0 text-header4'>
        {landing.kind === 'combo' ? t('eventos:landing.priceTitleCombo') : t('eventos:landing.priceTitle')}
      </h2>
      <div className='grid gap-2.5'>
        {rows.map((row, index) => (
          <div
            key={row.label}
            className={`flex items-start justify-between gap-4 ${
              index < rows.length - 1 ? 'border-b border-border pb-2.5' : ''
            }`}
          >
            <span className='text-sm'>{row.label}</span>
            <span className='shrink-0 text-right'>
              {row.installment_amounts && row.installment_amounts.length > 0 ? (
                <span className='mb-1 block text-xs font-medium text-muted-foreground'>
                  {installmentCaption(row.installment_amounts, t)}
                </span>
              ) : null}
              <span className={`block text-base font-bold ${index === 0 ? 'text-primary' : ''}`}>
                {Number(row.price) === 0 && landing.participation
                  ? t('eventos:participation.free')
                  : formatPrice(Number(row.price), 'COP')}
              </span>
            </span>
          </div>
        ))}
      </div>
      <p className='m-0 text-xs leading-relaxed text-muted-foreground'>{t('eventos:landing.priceHint')}</p>
    </div>
  );
}

export function EventoLanding({
  slug,
  preview,
  accessToken,
  repayPurchaseId = null,
}: {
  slug: string;
  preview: boolean;
  /** Legacy link-only events (`/eventos/acceso/:token`). */
  accessToken?: string;
  /** "Volver a pagar" from Mis reservas: opens the payment step of that purchase. */
  repayPurchaseId?: string | null;
}) {
  const { t } = useTranslation();
  const { isAuthenticated, ready, startSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const canPreview = useOrPermissions(AdminPermissions.eventos);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [simpleOpen, setSimpleOpen] = useState(false);
  const [repayOpen, setRepayOpen] = useState(Boolean(repayPurchaseId));
  const [pendingTypeId, setPendingTypeId] = useState<string | null>(null);
  const useAdminPreview = preview && canPreview;
  const canFetch = Boolean(accessToken || slug) && (!preview || (ready && canPreview));

  const { response, isLoading, error, reFetch } = usePromise(
    () =>
      accessToken
        ? DansshipAPI.eventos.getByAccessToken(accessToken)
        : useAdminPreview
          ? DansshipAPI.eventosAdmin.preview(slug)
          : DansshipAPI.eventos.getBySlug(slug),
    canFetch,
    [slug, preview, useAdminPreview, isAuthenticated, accessToken],
  );
  const landing = response?.ok ? response.data : undefined;
  const requestFailed = Boolean(error) || Boolean(response && !response.ok && response.status !== 404);

  useEffect(() => {
    if (!landing || !isAuthenticated) {
      return;
    }

    const pending = consumePendingEventoCheckoutIntent();

    if (pending === landing.slug && !isClosedPhase(landing.phase) && !landing.already_registered && !landing.sold_out) {
      setCheckoutOpen(true);
    }
  }, [isAuthenticated, landing]);

  // Signed out on a direct link to a "Registro simple" type's form: open the simple registration here.
  const simpleSignupTypeId = (location.state as { simpleSignupTypeId?: string } | null)?.simpleSignupTypeId;

  useEffect(() => {
    if (!landing || !simpleSignupTypeId || isAuthenticated) {
      return;
    }

    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    const type = landing.participation?.types.find(item => item.id === simpleSignupTypeId);

    if (type && !type.requires_account) {
      setPendingTypeId(type.id);
      setSimpleOpen(true);
    }
  }, [isAuthenticated, landing, location.pathname, location.search, navigate, simpleSignupTypeId]);

  if (preview && ready && !canPreview) {
    return <p className='text-muted-foreground'>{t('eventos:landing.notFound')}</p>;
  }

  if ((preview && !ready) || isLoading || (canFetch && response === null && !error)) {
    return <SpinnerLoader />;
  }

  if (requestFailed) {
    return (
      <div className='grid justify-items-center gap-3 py-8 text-center'>
        <p className='m-0 text-muted-foreground'>{t('eventos:landing.loadFailed')}</p>
        <Button type='button' color='primary' variant='solid' onClick={() => void reFetch()}>
          {t('eventos:landing.retry')}
        </Button>
      </div>
    );
  }

  if (!landing) {
    return <p className='text-muted-foreground'>{t('eventos:landing.notFound')}</p>;
  }

  if (isClosedPhase(landing.phase)) {
    return (
      <div className='mx-auto grid max-w-xl gap-5 pb-8 lg:max-w-3xl'>
        {useAdminPreview ? <PreviewBanner /> : null}
        <LandingHero landing={landing} showCapacity={false} />
        <ClosedNote landing={landing} />
        {landing.kind === 'event' ? <EventDetails landing={landing} showInstructor={!landing.participation} /> : null}
        <Link className='w-fit text-sm font-semibold text-primary' to={PageURLS.eventos} viewTransition>
          {t('eventos:landing.backToEvents')}
        </Link>
      </div>
    );
  }

  const goToLogin = (path: string = PageURLS.auth.login) => {
    setPendingEventoCheckoutIntent(landing.slug);
    navigate(path, { state: { from: location } });
  };

  const startCheckout = () => {
    if (landing.sold_out || landing.already_registered) {
      return;
    }

    if (!isAuthenticated && landing.simple_registration_enabled) {
      setSimpleOpen(true);

      return;
    }

    if (!isAuthenticated) {
      goToLogin();

      return;
    }

    setCheckoutOpen(true);
  };

  const registerSimply = async (person: SimplePersonInput): Promise<SimpleRegistrationOutcome> => {
    const { ok, error } = await DansshipAPI.eventos.simpleRegister(landing.slug, person);

    if (ok) {
      await startSession();

      if (pendingTypeId) {
        navigate(PageURLS.eventoSignupForm(landing.slug, pendingTypeId), { viewTransition: true });
      } else {
        setCheckoutOpen(true);
      }

      return 'created';
    }

    const code = error instanceof DansshipAPIError ? error.body.error_code : '';

    if (code === 'SIMPLE_REGISTRATION_ACCOUNT_EXISTS' || code === 'SIMPLE_REGISTRATION_IDENTITY_CONFLICT') {
      return 'exists';
    }

    toast.error(t('eventos:simpleRegistration.failed'));

    return 'failed';
  };

  // Events configured by participant types show one card per active type; the label never decides it.
  const participation = landing.participation ?? null;
  const offersSimpleRegistration =
    landing.simple_registration_enabled || Boolean(participation?.types.some(type => !type.requires_account));
  const priceRows: Array<LandingPriceRow> = participation ? [] : landing.price_rows;

  /** A type's button: simple registration when it allows it, otherwise the signup page (which asks to sign in). */
  const startType = (type: LandingParticipantType) => {
    if (!isAuthenticated && !type.requires_account) {
      setPendingTypeId(type.id);
      setSimpleOpen(true);

      return;
    }

    navigate(PageURLS.eventoSignupForm(landing.slug, type.id, useAdminPreview), { viewTransition: true });
  };
  const ctaDisabled = landing.sold_out || landing.already_registered;
  const ctaLabel = landing.already_registered
    ? t('eventos:landing.ctaAlreadyRegistered')
    : landing.sold_out
      ? t('eventos:landing.ctaSoldOut')
      : t('eventos:landing.cta');
  const notice = paymentNotice(
    {
      kind: landing.kind,
      installmentDueDates: landing.installment_due_dates,
      hasInstallmentAmounts: landingHasInstallmentAmounts(landing.price_rows),
      surface: 'landing',
    },
    t,
  );

  return (
    <div className='mx-auto grid max-w-xl gap-5 pb-8 lg:max-w-3xl'>
      {useAdminPreview ? <PreviewBanner /> : null}
      <LandingHero landing={landing} showCapacity />
      {landing.kind === 'event' ? (
        <EventDetails landing={landing} showInstructor={!participation} />
      ) : (
        <div className='grid gap-3 sm:grid-cols-2'>
          {landing.components.map(component => (
            <article key={component.slug} className='overflow-hidden rounded-2xl border bg-white'>
              <div className='aspect-[4/3] bg-secondary'>
                {component.image_url ? (
                  <img src={component.image_url} alt='' className='size-full object-cover' />
                ) : null}
              </div>
              <div className='grid gap-1 p-3'>
                <p className='m-0 text-xs font-semibold text-primary'>{component.date_label}</p>
                <h2 className='m-0 text-[15px] font-semibold'>{component.name}</h2>
                <p className='m-0 text-xs text-muted-foreground'>
                  {component.instructor_label}
                  {component.instructor_label && component.room_label ? ' · ' : ''}
                  {component.room_label}
                </p>
                <Link
                  className='mt-1 text-xs font-semibold text-primary'
                  to={`${PageURLS.eventoLanding(component.slug)}${preview ? '?preview=1' : ''}`}
                >
                  {t('eventos:landing.viewEvent')}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
      {participation?.types.map(type => (
        <ParticipantTypeCard key={type.id} type={type} onStart={startType} />
      ))}
      {priceRows.length > 0 ? <PriceBlock landing={landing} rows={priceRows} /> : null}
      {notice ? (
        <div className='flex items-start gap-2.5 rounded-xl bg-secondary p-3'>
          <LuInfo className='mt-0.5 size-4 shrink-0' aria-hidden />
          <p className='m-0 text-xs font-medium leading-relaxed'>{notice}</p>
        </div>
      ) : null}
      {participation ? null : (
        // Full width on phones (easy to reach with the thumb), right-aligned from tablets up.
        <div className='grid sm:flex sm:justify-end'>
          <Button
            type='button'
            color='primary'
            variant='solid'
            className='w-full sm:w-auto'
            disabled={ctaDisabled}
            onClick={startCheckout}
          >
            {ctaLabel}
          </Button>
        </div>
      )}
      {offersSimpleRegistration ? (
        <SimpleRegistrationDialog
          open={simpleOpen}
          onOpenChange={setSimpleOpen}
          title={t('eventos:simpleRegistration.title')}
          description={t('eventos:simpleRegistration.description')}
          submitLabel={t('eventos:simpleRegistration.continue')}
          termsLabel={t('eventos:simpleRegistration.terms')}
          placeholders
          onSubmit={registerSimply}
          existsNotice={
            <div className='grid gap-2 rounded-md border border-warning-600 bg-warning-50 p-3 text-sm'>
              <p className='m-0 font-semibold'>{t('eventos:simpleRegistration.exists')}</p>
              <p className='m-0'>{t('eventos:simpleRegistration.existsHint')}</p>
              <div className='flex flex-wrap gap-2'>
                <Button type='button' color='primary' variant='solid' size='small' onClick={() => goToLogin()}>
                  {t('eventos:simpleRegistration.login')}
                </Button>
                <Button
                  type='button'
                  color='primary'
                  variant='text'
                  size='small'
                  onClick={() => goToLogin(PageURLS.auth.forgotPassword)}
                >
                  {t('eventos:simpleRegistration.forgot')}
                </Button>
              </div>
            </div>
          }
        />
      ) : null}
      {participation ? (
        <SignupCheckoutModal
          landing={landing}
          isOpen={repayOpen && isAuthenticated && Boolean(repayPurchaseId)}
          repayPurchaseId={repayPurchaseId}
          onClose={() => setRepayOpen(false)}
        />
      ) : (
        <EventoCheckoutModal
          landing={landing}
          accessToken={accessToken}
          isOpen={checkoutOpen && !ctaDisabled}
          onClose={() => setCheckoutOpen(false)}
        />
      )}
    </div>
  );
}
