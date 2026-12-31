import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { ClassLevelsSection } from './class-levels-section';
import { LoginMethodsSection } from './login-methods-section';
import { NotificationsDialog } from './notifications-dialog';
import { ProfileDialog } from './profile-dialog';
import { ProfileSectionForm } from './profile-section-form';

import { useAuth } from '@contexts';
import { type AuthUser, DansshipAPI, ProfileDataKey } from '@core/api';
import { DISCIPLINES_OPTIONS, SCHEDULE_OPTIONS } from '@core/constants';
import { classLevelLabelKey } from '@helpers';
import { useNotificationPreferences, usePromise } from '@hooks';

/** `/profile?section=emails`: the link in the emails that can be turned off (ADR-084). */
const SECTION_QUERY_PARAM = 'section';
const EMAILS_SECTION = 'emails';

type Section = ProfileDataKey | 'levels' | 'login' | 'notifications';

/** The forms with two columns need more room. */
const DIALOG_WIDTH: Partial<Record<Section, string>> = {
  [ProfileDataKey.PROFILE]: 'sm:max-w-3xl',
  [ProfileDataKey.PREFERENCES]: 'sm:max-w-3xl',
  [ProfileDataKey.OPERATIONAL_PROFILE]: 'sm:max-w-3xl',
};

interface AccountRow {
  section: Section;
  title: string;
  subtitle?: string;
  summary: string;
}

const joinParts = (...parts: Array<string | null | undefined>) =>
  parts
    .map(part => part?.trim())
    .filter(Boolean)
    .join(' · ');

interface ProfileAccountProps {
  profile: AuthUser | null;
  isLoading: boolean;
  onChanged: () => Promise<unknown>;
}

/** «Tu cuenta»: each section says what it has and opens its form of the registration (ADR-093). */
export function ProfileAccount({ profile, isLoading, onChanged }: ProfileAccountProps) {
  const { t } = useTranslation();
  const { user, getProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [open, setOpen] = useState<Section | null>(
    searchParams.get(SECTION_QUERY_PARAM) === EMAILS_SECTION ? 'notifications' : null,
  );
  const isTeam = Boolean(user?.isCoach || user?.isInstructor);
  const notifications = useNotificationPreferences();
  const levels = usePromise(() => DansshipAPI.classLevels.listMine());
  const operational = usePromise(() => DansshipAPI.instructors.getOperationalProfile(), isTeam);
  const certifications = usePromise(() => DansshipAPI.instructors.listCertifications(), isTeam);

  if (!user) return null;

  const optionLabels = (options: Array<{ value: string; label: string }>, values: Array<string> | undefined) =>
    (values ?? [])
      .map(value => options.find(option => option.value === value))
      .filter(option => option !== undefined)
      .map(option => t(option.label))
      .join(', ');

  const classLevels = levels.response?.data?.items ?? [];
  const turnedOff = notifications.preferences.filter(({ enabled }) => !enabled);
  const emergencyContact = profile?.health_profile?.emergency_contact_name;
  const teachingDays = new Set(operational.response?.data?.availability.map(slot => slot.day_of_week)).size;

  const rows: Array<AccountRow | false> = [
    {
      section: ProfileDataKey.PROFILE,
      title: t('auth:onboarding.steps.first.title'),
      subtitle: t('profile:account.profileSubtitle'),
      summary: joinParts(
        profile?.full_name,
        profile?.phone_number && `${profile.phone_country_code ?? ''} ${profile.phone_number}`,
        profile?.city,
      ),
    },
    {
      section: ProfileDataKey.HEALTH,
      title: t('auth:onboarding.steps.second.title'),
      subtitle: t('profile:account.healthSubtitle'),
      summary: emergencyContact ? t('profile:account.emergencyContact', { name: emergencyContact }) : '',
    },
    {
      section: ProfileDataKey.PREFERENCES,
      title: t('auth:onboarding.steps.third.title'),
      subtitle: t('profile:account.preferencesSubtitle'),
      summary: joinParts(
        optionLabels(DISCIPLINES_OPTIONS, profile?.preferences?.disciplines),
        optionLabels(SCHEDULE_OPTIONS, profile?.preferences?.preferred_schedules),
      ),
    },
    classLevels.length > 0 && {
      section: 'levels',
      title: t('profile:classLevels.title'),
      subtitle: t('profile:classLevels.description'),
      summary: joinParts(
        ...classLevels
          .filter(item => item.level)
          .map(item => `${item.class_type_name}: ${t(classLevelLabelKey(item.level) ?? '')}`),
      ),
    },
    isTeam && {
      section: ProfileDataKey.OPERATIONAL_PROFILE,
      title: t('auth:onboarding.instructorSteps.first.title'),
      subtitle: t('profile:account.operationalSubtitle'),
      summary: joinParts(
        operational.response?.data?.disciplines.map(item => item.discipline_name).join(', '),
        teachingDays ? t('profile:account.availableDays', { count: teachingDays }) : '',
      ),
    },
    isTeam && {
      section: ProfileDataKey.CERTIFICATIONS,
      title: t('auth:onboarding.instructorSteps.second.title'),
      subtitle: t('profile:account.certificationsSubtitle'),
      summary: (certifications.response?.data ?? []).map(item => item.title).join(', '),
    },
    {
      section: 'login',
      title: t('profile:loginMethods.title'),
      summary: joinParts(user.email, user.hasGoogle ? t('profile:loginMethods.googleLinked') : ''),
    },
    {
      section: 'notifications',
      title: t('profile:notifications.title'),
      summary: turnedOff.length
        ? t('profile:notifications.turnedOff', {
            names: turnedOff.map(({ type }) => t(`profile:emailPreferences.types.${type}.title`)).join(', '),
          })
        : notifications.hasLoaded
          ? t('profile:notifications.all')
          : '',
    },
  ];
  const visibleRows = rows.filter(row => row !== false);
  const current = visibleRows.find(row => row.section === open);
  const isReady = (section: Section) => {
    if (section === ProfileDataKey.OPERATIONAL_PROFILE) return Boolean(profile && operational.response?.ok);

    if (section === ProfileDataKey.CERTIFICATIONS) return Boolean(profile && certifications.response?.ok);

    return section === 'levels' || section === 'login' || section === 'notifications' || Boolean(profile);
  };

  const close = () => {
    if (open === 'levels') void levels.reFetch().catch(() => undefined);

    if (searchParams.has(SECTION_QUERY_PARAM)) {
      setSearchParams({}, { replace: true, preventScrollReset: true });
    }

    setOpen(null);
  };

  const handleSaved = () => {
    if (open === ProfileDataKey.OPERATIONAL_PROFILE) void operational.reFetch().catch(() => undefined);

    if (open === ProfileDataKey.CERTIFICATIONS) void certifications.reFetch().catch(() => undefined);

    if (open === ProfileDataKey.PROFILE) void getProfile();

    void onChanged().catch(() => undefined);
    close();
  };

  return (
    <section className='grid content-start gap-3.5' aria-labelledby='profile-account' data-sentry-mask>
      <h2 id='profile-account' className='m-0 font-title text-2xl leading-tight font-bold tracking-normal text-primary'>
        {t('profile:account.title')}
      </h2>
      <ul className='m-0 list-none divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white p-0'>
        {visibleRows.map(({ section, title, summary }) => (
          <li key={section} className='flex min-h-18 items-center justify-between gap-3 py-3 pr-2 pl-4'>
            <div className='min-w-0'>
              <h3 className='m-0 font-main text-[15px] leading-snug font-semibold tracking-normal'>{title}</h3>
              {summary ? <p className='m-0 text-sm text-muted-foreground wrap-anywhere'>{summary}</p> : null}
            </div>
            <Button
              variant='text'
              color='primary'
              size='small'
              className='min-h-11 flex-none'
              aria-label={t(section === 'login' ? 'profile:account.changeSection' : 'profile:account.editSection', {
                section: title,
              })}
              // Without what they have, the form would open empty and saving it would erase it.
              disabled={!isReady(section)}
              onClick={() => setOpen(section)}
            >
              {t(section === 'login' ? 'profile:account.change' : 'common:edit')}
            </Button>
          </li>
        ))}
      </ul>
      {!profile && !isLoading ? (
        <p role='alert' className='m-0 flex flex-wrap items-center gap-2 text-sm text-muted-foreground'>
          {t('profile:fetchFailed')}
          <Button variant='text' color='primary' size='small' onClick={() => void onChanged().catch(() => undefined)}>
            {t('profile:emailPreferences.retry')}
          </Button>
        </p>
      ) : null}

      {open === 'notifications' ? (
        <NotificationsDialog notifications={notifications} isTeam={isTeam} onClose={close} />
      ) : open && current ? (
        <ProfileDialog
          title={current.title}
          description={current.subtitle}
          onClose={close}
          className={DIALOG_WIDTH[open]}
        >
          {open === 'levels' ? (
            <ClassLevelsSection />
          ) : open === 'login' ? (
            <LoginMethodsSection />
          ) : profile ? (
            <ProfileSectionForm
              section={open}
              profile={profile}
              operational={operational.response?.data}
              certifications={certifications.response?.data ?? undefined}
              onSaved={handleSaved}
            />
          ) : null}
        </ProfileDialog>
      ) : null}
    </section>
  );
}
