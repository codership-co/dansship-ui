import { Button } from 'polpo/components';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { InstructorConfirmationCard } from '../admin-instructor-confirmation';

import { SpinnerLoader } from '@components/loaders';
import { ProfilePicture, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { useOrPermissions } from '@contexts';
import { type AdminUserDetailsResponse, type AdminUserHealthProfile, type AppUsage } from '@core/api';
import {
  DISCIPLINES_OPTIONS,
  DISCOVERY_OPTIONS,
  GOALS_OPTIONS,
  LEVEL_OPTIONS,
  PageURLS,
  SCHEDULE_OPTIONS,
} from '@core/constants';
import { AdminPermissions } from '@core/permissions';
import { buildRegisteredPhoneWhatsAppLink, formatCalendarDay, goalSentence, toColombiaDateKey } from '@helpers';

interface UserDetailsHeaderProps {
  userId: string;
  email?: string | null;
  fullName?: string | null;
  photoUrl?: string | null;
  isLoading?: boolean;
}

export function UserDetailsHeader({ userId, email, fullName, photoUrl, isLoading = false }: UserDetailsHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className='flex flex-wrap items-center justify-between gap-3'>
      <div className='flex items-center gap-4'>
        {isLoading && !email ? (
          <div className='size-20 shrink-0 animate-pulse rounded-full bg-muted' aria-hidden />
        ) : (
          <ProfilePicture
            className='size-20 shrink-0 border-2 border-primary'
            image={photoUrl || undefined}
            alt={fullName || email || undefined}
            useAuthFallback={false}
          />
        )}
        <div>
          {isLoading && !email ? (
            <div className='h-7 w-56 animate-pulse rounded-md bg-muted' aria-hidden />
          ) : email ? (
            <h4 className='text-primary'>{email}</h4>
          ) : null}
          <p className='mt-1 font-mono text-sm text-muted-foreground'>{userId}</p>
        </div>
      </div>

      <Link to={PageURLS.admin.users} viewTransition>
        <Button color='primary' size='small' variant='flat'>
          {t('admin:users.details.backToList')}
        </Button>
      </Link>
    </div>
  );
}

interface UserDetailsProps {
  user?: AdminUserDetailsResponse | null;
  isLoading: boolean;
  hasError: boolean;
}

function displayValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return '-';
  }

  return String(value);
}

function displayList(values: Array<string> | null | undefined): string {
  if (!values?.length) {
    return '-';
  }

  return values.join(', ');
}

function DetailField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className='text-xs uppercase tracking-[0.06em] text-muted-foreground'>{label}</dt>
      <dd className='mt-1 text-sm text-foreground'>{value}</dd>
    </div>
  );
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className='grid grid-cols-1 gap-4'>
      <h5 className='text-sm font-semibold text-foreground'>{title}</h5>
      <dl className='grid grid-cols-1 gap-6 rounded-[calc(var(--radius)+4px)] bg-background-paper p-5 sm:grid-cols-2'>
        {children}
      </dl>
    </section>
  );
}

function HealthFields({
  health,
  t,
}: {
  health: AdminUserHealthProfile | null | undefined;
  t: (key: string) => string;
}) {
  const phone =
    health?.emergency_contact_phone_country_code || health?.emergency_contact_phone_number
      ? `${health?.emergency_contact_phone_country_code ?? ''} ${health?.emergency_contact_phone_number ?? ''}`.trim()
      : '-';

  return (
    <>
      <DetailField
        label={t('admin:users.details.health.emergencyContactName')}
        value={displayValue(health?.emergency_contact_name)}
      />
      <DetailField
        label={t('admin:users.details.health.emergencyContactRelative')}
        value={displayValue(health?.emergency_contact_relative)}
      />
      <DetailField label={t('admin:users.details.health.emergencyContactPhone')} value={phone} />
      <DetailField label={t('admin:users.details.health.eps')} value={displayValue(health?.eps)} />
      <div className='sm:col-span-2'>
        <DetailField
          label={t('admin:users.details.health.medicalConditions')}
          value={displayValue(health?.existing_medical_conditions)}
        />
      </div>
    </>
  );
}

type OptionList = Array<{ value: string; label: string }>;

/** Label of a stored option; a value that is no longer offered stays as it is. */
function optionLabel(t: (key: string) => string, options: OptionList, value: string) {
  const option = options.find(item => item.value === value);

  return option ? t(option.label) : value;
}

function GoalFields({ user }: { user: AdminUserDetailsResponse }) {
  const { t, i18n } = useTranslation();
  const day = (instant: string) => formatCalendarDay(toColombiaDateKey(instant), i18n.language);
  // The current goal is the one without an end; what was marked at registration may be several.
  const previous = user.goal_history.filter(item => item.ended_at !== null || !user.goal);

  return (
    <>
      <div className='sm:col-span-2'>
        <DetailField
          label={t('admin:users.details.preferences.goal')}
          value={
            user.goal ? (
              <>
                <strong className='font-semibold wrap-anywhere'>{goalSentence(t, user.goal)}</strong>
                <span className='block text-muted-foreground'>
                  {[
                    t('admin:users.details.preferences.goalSince', { date: day(user.goal.started_at) }),
                    user.goal.custom_text && t('admin:users.details.preferences.ownWords'),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </>
            ) : (
              '-'
            )
          }
        />
      </div>
      {previous.length > 0 ? (
        <div className='sm:col-span-2'>
          <DetailField
            label={t('admin:users.details.preferences.previousGoals')}
            value={
              <ul className='m-0 grid list-none divide-y divide-border p-0'>
                {previous.map(item => (
                  <li key={item.started_at} className='flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2.5'>
                    <span className='wrap-anywhere'>
                      {item.custom_text ?? item.options.map(option => optionLabel(t, GOALS_OPTIONS, option)).join(', ')}
                    </span>
                    <span className='text-muted-foreground'>
                      {[
                        item.ended_at
                          ? t('admin:users.details.preferences.goalPeriod', {
                              from: day(item.started_at),
                              to: day(item.ended_at),
                            })
                          : day(item.started_at),
                        item.from_registration && t('admin:users.details.preferences.registration'),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
            }
          />
        </div>
      ) : null}
    </>
  );
}

function AppFields({ usage }: { usage: AppUsage }) {
  const { t, i18n } = useTranslation();
  const day = (instant: string) => formatCalendarDay(toColombiaDateKey(instant), i18n.language);
  const status = usage.uses_app ? 'active' : usage.devices.length > 0 ? 'inactive' : 'never';

  return (
    <>
      <DetailField
        label={t('admin:users.details.app.usage')}
        value={t(`admin:users.details.app.${status}`, { days: usage.active_window_days })}
      />
      {usage.devices.map(device => (
        <DetailField
          key={`${device.first_seen_at}-${device.model}`}
          label={t('admin:users.details.app.phone')}
          value={
            <>
              <strong className='font-semibold'>
                {device.model} · {device.platform === 'ios' ? 'iOS' : 'Android'} {device.os_version}
              </strong>
              {[
                t('admin:users.details.app.version', { version: device.app_version }),
                t('admin:users.details.app.lastUse', { date: day(device.last_seen_at) }),
                t('admin:users.details.app.firstUse', { date: day(device.first_seen_at) }),
                t('admin:users.details.app.notifications', {
                  status: t(`admin:users.details.app.permission.${device.notification_permission}`),
                }),
              ].map(line => (
                <span key={line} className='block text-muted-foreground'>
                  {line}
                </span>
              ))}
            </>
          }
        />
      ))}
    </>
  );
}

function PreferenceFields({ user }: { user: AdminUserDetailsResponse }) {
  const { t } = useTranslation();
  const { preferences } = user;
  const labels = (options: OptionList, values: Array<string | null | undefined> | undefined) =>
    displayList(
      values?.filter(value => value !== null && value !== undefined).map(value => optionLabel(t, options, value)),
    );

  return (
    <>
      <GoalFields user={user} />
      <DetailField
        label={t('admin:users.details.preferences.heardAboutUs')}
        value={labels(DISCOVERY_OPTIONS, [preferences?.heard_about_us])}
      />
      <DetailField
        label={t('admin:users.details.preferences.currentLevel')}
        value={labels(LEVEL_OPTIONS, [preferences?.current_level])}
      />
      <DetailField
        label={t('admin:users.details.preferences.disciplines')}
        value={labels(DISCIPLINES_OPTIONS, preferences?.disciplines)}
      />
      <DetailField
        label={t('admin:users.details.preferences.preferredSchedules')}
        value={labels(SCHEDULE_OPTIONS, preferences?.preferred_schedules)}
      />
    </>
  );
}

export function UserDetails({ user, isLoading, hasError }: UserDetailsProps) {
  const { t, i18n } = useTranslation();
  const canManageConfirmation = useOrPermissions(AdminPermissions.instructorConfirmationRules);

  if (isLoading) {
    return (
      <div className='grid place-content-center rounded-3xl bg-white/50 px-8 py-16 text-center'>
        <SpinnerLoader message={t('admin:users.details.loading')} />
      </div>
    );
  }

  if (hasError || !user) {
    return (
      <section className='grid gap-4 place-content-center rounded-3xl bg-white/50 px-8 py-16 text-center'>
        <p>{t('admin:users.details.notFound')}</p>
        <Link to={PageURLS.admin.users} viewTransition>
          <Button color='primary' size='small' variant='flat'>
            {t('admin:users.details.backToList')}
          </Button>
        </Link>
      </section>
    );
  }

  const phoneLabel =
    user.phone_country_code || user.phone_number
      ? `${user.phone_country_code ?? ''} ${user.phone_number ?? ''}`.trim()
      : '-';
  const phoneHref = buildRegisteredPhoneWhatsAppLink(user.phone_country_code, user.phone_number);
  const document =
    user.document_type || user.document_value ? `${user.document_type ?? ''} ${user.document_value ?? ''}`.trim() : '-';
  const instructor = user.instructor_profile;
  const availability = instructor?.availability ?? [];
  const disciplines = instructor?.disciplines ?? [];
  const certifications = instructor?.certifications ?? [];

  return (
    <div className='grid grid-cols-1 gap-8'>
      <DetailSection title={t('admin:users.details.sections.profile')}>
        <DetailField label={t('admin:users.columns.fullName')} value={displayValue(user.full_name)} />
        <DetailField label={t('admin:users.details.alias')} value={displayValue(user.display_name)} />
        <DetailField
          label={t('admin:users.details.birthDate')}
          value={user.birth_date ? formatCalendarDay(user.birth_date, i18n.language) : '-'}
        />
        {user.guardian_first_name || user.guardian_last_name || user.guardian_phone_number ? (
          <>
            <DetailField
              label={t('admin:users.details.guardian')}
              value={[user.guardian_first_name, user.guardian_last_name].filter(Boolean).join(' ') || '-'}
            />
            <DetailField
              label={t('admin:users.details.guardianPhone')}
              value={[user.guardian_phone_country_code, user.guardian_phone_number].filter(Boolean).join(' ') || '-'}
            />
          </>
        ) : null}
        <DetailField
          label={t('admin:users.details.phoneNumber')}
          value={
            phoneHref ? (
              <a
                href={phoneHref}
                target='_blank'
                rel='noreferrer'
                className='text-primary underline underline-offset-2'
              >
                {phoneLabel}
              </a>
            ) : (
              phoneLabel
            )
          }
        />
        <DetailField label={t('admin:users.details.documentNumber')} value={document} />
        <DetailField label={t('admin:users.details.city')} value={displayValue(user.city)} />
        <DetailField label={t('admin:users.details.address')} value={displayValue(user.address)} />
        <DetailField label={t('admin:users.details.preferredLanguage')} value={displayValue(user.preferred_language)} />
        <DetailField
          label={t('admin:users.details.isActive')}
          value={user.is_active ? t('common:yes', { defaultValue: 'Sí' }) : t('common:no', { defaultValue: 'No' })}
        />
        <DetailField
          label={t('admin:users.details.isEmailVerified')}
          value={
            user.is_email_verified ? t('common:yes', { defaultValue: 'Sí' }) : t('common:no', { defaultValue: 'No' })
          }
        />
        <DetailField
          label={t('admin:users.details.onboardingCompleted')}
          value={
            user.onboarding_completed ? t('common:yes', { defaultValue: 'Sí' }) : t('common:no', { defaultValue: 'No' })
          }
        />
        <div className='sm:col-span-2'>
          <DetailField
            label={t('admin:users.details.pendingSteps')}
            value={displayList(user.onboarding_pending_steps)}
          />
        </div>
        <div className='sm:col-span-2'>
          <dt className='text-xs uppercase tracking-[0.06em] text-muted-foreground'>
            {t('admin:users.columns.roles')}
          </dt>
          <dd className='mt-2 flex flex-wrap gap-2'>
            {user.roles.length > 0 ? (
              user.roles.map(role => (
                <span
                  key={role}
                  className='rounded-(--radius) bg-surface-container-highest px-2 py-1 text-sm text-foreground'
                >
                  {role}
                </span>
              ))
            ) : (
              <span className='text-sm text-muted-foreground'>{t('admin:users.noRoles')}</span>
            )}
          </dd>
        </div>
      </DetailSection>

      <DetailSection title={t('admin:users.details.sections.health')}>
        <HealthFields health={user.health_profile} t={t} />
      </DetailSection>

      <DetailSection title={t('admin:users.details.sections.preferences')}>
        <PreferenceFields user={user} />
      </DetailSection>

      {user.app_usage ? (
        <DetailSection title={t('admin:users.details.sections.app')}>
          <AppFields usage={user.app_usage} />
        </DetailSection>
      ) : null}

      {user.has_instructor_profile ? (
        <section className='grid grid-cols-1 gap-4'>
          <h5 className='text-sm font-semibold text-foreground'>
            {t('admin:users.details.sections.instructorOnboarding')}
          </h5>
          <dl className='grid grid-cols-1 gap-6 rounded-[calc(var(--radius)+4px)] bg-background-paper p-5 sm:grid-cols-2'>
            <DetailField
              label={t('admin:users.details.instructor.onboardingCompleted')}
              value={
                user.instructor_onboarding_completed
                  ? t('common:yes', { defaultValue: 'Sí' })
                  : t('common:no', { defaultValue: 'No' })
              }
            />
            <DetailField
              label={t('admin:users.details.instructor.businessStatus')}
              value={displayValue(user.instructor_business_status ?? instructor?.business_status)}
            />
            <DetailField
              label={t('admin:users.details.instructor.instagram')}
              value={displayValue(instructor?.instagram)}
            />
            <DetailField label={t('admin:users.details.instructor.bio')} value={displayValue(instructor?.bio)} />
          </dl>

          <div className='grid grid-cols-1 gap-2'>
            <h6 className='text-xs uppercase tracking-[0.06em] text-muted-foreground'>
              {t('admin:users.details.instructor.availability')}
            </h6>
            {availability.length === 0 ? (
              <p className='text-sm text-muted-foreground'>{t('admin:users.details.instructor.emptyAvailability')}</p>
            ) : (
              <div className='rounded-md border bg-white/50'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('admin:users.details.instructor.columns.day')}</TableHead>
                      <TableHead>{t('admin:users.details.instructor.columns.start')}</TableHead>
                      <TableHead>{t('admin:users.details.instructor.columns.end')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {availability.map(slot => (
                      <TableRow key={`${slot.day_of_week}-${slot.start_time}-${slot.end_time}`}>
                        <TableCell>
                          {t(`common:days.${slot.day_of_week}`, { defaultValue: slot.day_of_week })}
                        </TableCell>
                        <TableCell>{slot.start_time}</TableCell>
                        <TableCell>{slot.end_time}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>

          {instructor?.id && canManageConfirmation ? (
            <InstructorConfirmationCard
              instructorProfileId={instructor.id}
              instructorName={user.display_name || user.full_name || user.email}
            />
          ) : null}

          <div className='grid grid-cols-1 gap-2'>
            <h6 className='text-xs uppercase tracking-[0.06em] text-muted-foreground'>
              {t('admin:users.details.instructor.disciplines')}
            </h6>
            {disciplines.length === 0 ? (
              <p className='text-sm text-muted-foreground'>{t('admin:users.details.instructor.emptyDisciplines')}</p>
            ) : (
              <div className='rounded-md border bg-white/50'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('admin:users.details.instructor.columns.discipline')}</TableHead>
                      <TableHead>{t('admin:users.details.instructor.columns.years')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {disciplines.map(item => (
                      <TableRow key={item.discipline_name}>
                        <TableCell>{item.discipline_name}</TableCell>
                        <TableCell>{item.years_experience}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>

          <div className='grid grid-cols-1 gap-2'>
            <h6 className='text-xs uppercase tracking-[0.06em] text-muted-foreground'>
              {t('admin:users.details.instructor.certifications')}
            </h6>
            {certifications.length === 0 ? (
              <p className='text-sm text-muted-foreground'>{t('admin:users.details.instructor.emptyCertifications')}</p>
            ) : (
              <div className='rounded-md border bg-white/50'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('admin:users.details.instructor.columns.title')}</TableHead>
                      <TableHead>{t('admin:users.details.instructor.columns.issuer')}</TableHead>
                      <TableHead>{t('admin:users.details.instructor.columns.issueDate')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {certifications.map(cert => (
                      <TableRow key={cert.id}>
                        <TableCell>{cert.title}</TableCell>
                        <TableCell>{cert.issuer}</TableCell>
                        <TableCell>
                          {cert.issue_date ? formatCalendarDay(cert.issue_date, i18n.language) : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
