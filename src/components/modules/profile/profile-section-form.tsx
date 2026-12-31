import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import {
  BasicProfileForm,
  CertificationsProfileForm,
  HealthProfileForm,
  OperationalProfileForm,
  PreferencesProfileForm,
} from '@components/forms';
import {
  type AuthUser,
  DansshipAPI,
  type DaysOfWeek,
  type InstructorCertification,
  type InstructorOperationalProfile,
  ProfileDataKey,
} from '@core/api';
import { parseCalendarDay, toCalendarDay, toGoalPayload } from '@helpers';
import { useCallablePromise } from '@hooks';

interface ProfileSectionFormProps {
  section: ProfileDataKey;
  profile: AuthUser;
  operational?: InstructorOperationalProfile | null;
  certifications?: Array<InstructorCertification>;
  onSaved: () => void;
}

/** The same form of the registration step, filled in with what they have. */
export function ProfileSectionForm({
  section,
  profile,
  operational,
  certifications,
  onSaved,
}: ProfileSectionFormProps) {
  const { t } = useTranslation();
  const submitLabel = t('common:save');
  const isCertifications = section === ProfileDataKey.CERTIFICATIONS;

  const { call: save, isLoading } = useCallablePromise(async (request: () => Promise<unknown>) => {
    try {
      await request();
    } catch {
      toast.error(t(isCertifications ? 'profile:certificationsSaveFailed' : 'profile:saveFailed'));

      return;
    }

    toast.success(t(isCertifications ? 'profile:certificationsSaveSuccess' : 'profile:saveSuccess'));
    onSaved();
  });

  switch (section) {
    case ProfileDataKey.PROFILE:
      return (
        <BasicProfileForm
          isLoading={isLoading}
          error=''
          showPhotoUpload={false}
          submitLabel={submitLabel}
          defaultValues={{
            full_name: profile.full_name ?? '',
            birth_date: parseCalendarDay(profile.birth_date),
            phone_country_code: profile.phone_country_code ?? '',
            phone_number: profile.phone_number ?? '',
            document_type: profile.document_type ?? '',
            document_value: profile.document_value ?? '',
            city: profile.city ?? '',
            address: profile.address ?? '',
            guardian_first_name: profile.guardian_first_name ?? '',
            guardian_last_name: profile.guardian_last_name ?? '',
            guardian_phone_country_code: profile.guardian_phone_country_code || '+57',
            guardian_phone_number: profile.guardian_phone_number ?? '',
          }}
          onSubmit={data =>
            void save(() =>
              DansshipAPI.auth.updateProfile({
                full_name: data.full_name,
                birth_date: toCalendarDay(data.birth_date),
                phone_country_code: data.phone_country_code,
                phone_number: data.phone_number,
                document_type: data.document_type,
                document_value: data.document_value,
                city: data.city,
                address: data.address,
                guardian_first_name: data.guardian_first_name,
                guardian_last_name: data.guardian_last_name,
                guardian_phone_country_code: data.guardian_phone_country_code,
                guardian_phone_number: data.guardian_phone_number,
              }),
            )
          }
        />
      );
    case ProfileDataKey.HEALTH: {
      const health = profile.health_profile;

      return (
        <HealthProfileForm
          isLoading={isLoading}
          error=''
          showSkip={false}
          submitLabel={submitLabel}
          defaultValues={{
            emergency_contact_name: health?.emergency_contact_name ?? '',
            emergency_contact_relative: health?.emergency_contact_relative ?? '',
            emergency_contact_phone_country_code: health?.emergency_contact_phone_country_code || '+57',
            emergency_contact_phone_number: health?.emergency_contact_phone_number ?? '',
            eps: health?.eps ?? '',
            existing_medical_conditions: health?.existing_medical_conditions ?? '',
          }}
          onContinue={data => void save(() => DansshipAPI.auth.updateProfile({ health_profile: data }))}
        />
      );
    }
    case ProfileDataKey.PREFERENCES: {
      const preferences = profile.preferences;

      return (
        <PreferencesProfileForm
          isLoading={isLoading}
          error=''
          submitLabel={submitLabel}
          defaultValues={{
            heard_about_us: preferences?.heard_about_us ?? '',
            goal: profile.goal ?? null,
            current_level: preferences?.current_level ?? '',
            disciplines: preferences?.disciplines ?? [],
            preferred_schedules: preferences?.preferred_schedules ?? [],
          }}
          onComplete={({ goal, ...data }) =>
            void save(() => DansshipAPI.auth.updateProfile({ preferences: { ...data, goal: toGoalPayload(goal) } }))
          }
        />
      );
    }
    case ProfileDataKey.OPERATIONAL_PROFILE:
      return (
        <OperationalProfileForm
          isLoading={isLoading}
          error=''
          submitLabel={submitLabel}
          defaultValues={{
            instagram: operational?.instagram ?? '',
            availability: (operational?.availability ?? []).map(slot => ({
              day_of_week: slot.day_of_week as DaysOfWeek,
              start_time: slot.start_time,
              end_time: slot.end_time,
            })),
            disciplines: operational?.disciplines ?? [],
          }}
          onSubmit={data =>
            void save(async () => {
              const { ok, error } = await DansshipAPI.instructors.updateOperationalProfile(data);

              if (!ok) throw error ?? new Error('Failed to update the operational profile');
            })
          }
        />
      );
    case ProfileDataKey.CERTIFICATIONS:
      return (
        <CertificationsProfileForm
          isLoading={isLoading}
          error={null}
          submitLabel={submitLabel}
          defaultDocuments={(certifications ?? []).map(certification => ({
            certificationId: certification.id,
            title: certification.title,
            issuer: certification.issuer,
            file_key: certification.file_key,
            issue_date: certification.issue_date,
          }))}
          uploadDocument={file => DansshipAPI.instructors.uploadCertificationDocument(file)}
          onComplete={documents =>
            void save(async () => {
              for (const document of documents.filter(item => !item.certificationId && item.file_key)) {
                const { ok, error } = await DansshipAPI.instructors.createCertification({
                  title: document.title,
                  issuer: document.issuer,
                  file_key: document.file_key!,
                  issue_date: document.issue_date ?? null,
                });

                if (!ok) throw error ?? new Error('Failed to create certification');
              }
            })
          }
        />
      );
  }
}
