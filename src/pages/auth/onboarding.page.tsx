import { Button } from 'polpo/components';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';

import { Container, Section, SectionHeading } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { OnboardingInstructorTrack, OnboardingStudentTrack, ProfileGateNotice } from '@components/modules';
import { FEATURE_FLAG, OnboardingProvider, SecurityGuard, useAuth } from '@contexts';
import { ProfileTrackKey } from '@core/api';
import { PageURLS } from '@core/constants';
import { buildProfileResumeState, mustCompleteOnboarding, readProfileGate } from '@helpers';
import { useOnboarding } from '@hooks';

function OnboardingPageContent() {
  const { t } = useTranslation();
  const { status, isLoading, currentStep } = useOnboarding();
  const { user, requireOnboarding } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const showCompletionScreen = status !== null && (!currentStep?.track || !status.required);
  // A pending profile may wait, except an instructor's track (ADR-062, addendum 2026-12-09).
  const canPostpone = Boolean(user && !mustCompleteOnboarding(user));
  const gate = useMemo(
    () =>
      canPostpone
        ? (readProfileGate(location.state) ?? { reason: 'signin' as const, returnTo: PageURLS.classes })
        : null,
    [canPostpone, location.state],
  );
  const returnsToAction = Boolean(gate && gate.reason !== 'signin');

  // Back to the class or plan once the session knows the profile is complete, so the action is not gated again.
  useEffect(() => {
    if (!gate || !returnsToAction || !showCompletionScreen || requireOnboarding) return;

    navigate(gate.returnTo, { replace: true, state: buildProfileResumeState(gate.resume), viewTransition: true });
  }, [gate, navigate, requireOnboarding, returnsToAction, showCompletionScreen]);

  const completeLater = () => {
    if (!gate) return;

    navigate(gate.returnTo, { replace: true, viewTransition: true });
  };

  useEffect(() => {
    if (!showCompletionScreen) return;

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [showCompletionScreen]);

  if (isLoading && !status) {
    return (
      <Section className='min-h-dvh' navbarPadding>
        <Container>
          <SpinnerLoader />
        </Container>
      </Section>
    );
  }

  if (showCompletionScreen && returnsToAction) {
    return (
      <Section className='min-h-dvh' navbarPadding>
        <Container>
          <SpinnerLoader />
        </Container>
      </Section>
    );
  }

  if (showCompletionScreen) {
    return (
      <Section className='min-h-dvh' navbarPadding>
        <SectionHeading
          intro={t('auth:onboarding.completeIntro')}
          title={t('auth:onboarding.completeTitle')}
          subtitle={t('auth:onboarding.completeSubtitle')}
        />
        <Container className='bg-gradient-onboarding grid justify-center gap-25 justify-items-center pt-20 pb-10'>
          <section className='relative size-40 sm:size-60 lg:size-100 bg-accent rounded-full'>
            <img
              src='/assets/images/home/bailarina.webp'
              alt='Dansship'
              className='absolute left-1/2 top-1/2 max-w-[initial] w-7/8 -translate-x-1/2 translate-y-[-70%] block'
            />
          </section>

          <section className='flex gap-4 items-center flex-wrap justify-center py-4 px-4 sm:py-8 sm:px-16 bg-white/20 backdrop-blur-xs rounded-2xl'>
            <Link to={PageURLS.home}>
              <Button color='primary' size='small'>
                {t('auth:onboarding:home')}
              </Button>
            </Link>
            <Link to={PageURLS.profile.subscription}>
              <Button color='secondary' size='small'>
                {t('auth:onboarding:subscriptions')}
              </Button>
            </Link>
            <Link to={PageURLS.profile.root}>
              <Button color='tertiary' size='small'>
                {t('auth:onboarding:myProfle')}
              </Button>
            </Link>
            <Link to={PageURLS.classes}>
              <Button color='accent' size='small'>
                {t('auth:onboarding:schedule')}
              </Button>
            </Link>
          </section>
        </Container>
      </Section>
    );
  }

  return (
    <Section className='min-h-dvh' navbarPadding>
      {currentStep?.track === ProfileTrackKey.STUDENT && (
        <OnboardingStudentTrack
          notice={
            gate && (
              <ProfileGateNotice
                reason={gate.reason}
                target={gate.target}
                actionLabel={t('auth:onboarding.gate.later')}
                onAction={completeLater}
              />
            )
          }
        />
      )}
      {currentStep?.track === ProfileTrackKey.INSTRUCTOR && <OnboardingInstructorTrack />}
    </Section>
  );
}

function OnboardingPage() {
  return (
    <OnboardingProvider>
      <OnboardingPageContent />
    </OnboardingProvider>
  );
}

export const SecureOnboardingPage = SecurityGuard(OnboardingPage, {
  redirect: PageURLS.auth.login,
  requiresAuth: true,
  featureFlags: [FEATURE_FLAG.areAuthPagesEnabled],
});
