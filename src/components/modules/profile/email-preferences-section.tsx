import { Button } from 'polpo/components';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { SpinnerLoader } from '@components/loaders';
import { Switch } from '@components/ui';
import { DansshipAPI, type NotificationPreference } from '@core/api';
import { usePromise } from '@hooks';

/** `/profile?section=emails`: the link in the emails that can be turned off. */
const SECTION_QUERY_PARAM = 'section';
const EMAILS_SECTION = 'emails';

/** The person's own choice of the emails that can be turned off (ADR-084). */
export function EmailPreferencesSection() {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const sectionRef = useRef<HTMLElement>(null);
  const { response, error, isLoading, reFetch } = usePromise(() => DansshipAPI.notifications.getMyPreferences());
  // What the person just chose, on top of the list loaded at first.
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const [savingType, setSavingType] = useState<string | null>(null);

  const isRequested = searchParams.get(SECTION_QUERY_PARAM) === EMAILS_SECTION;
  const hasLoaded = Boolean(response);
  const hasFailed = !isLoading && (Boolean(error) || response?.ok === false);

  useEffect(() => {
    if (isRequested && hasLoaded) {
      sectionRef.current?.scrollIntoView({ block: 'center' });
    }
  }, [isRequested, hasLoaded]);

  // A notice this version has no copy for is not shown.
  const preferences = (response?.data ?? []).filter(({ type }) =>
    i18n.exists(`profile:emailPreferences.types.${type}.title`),
  );

  const save = async (preference: NotificationPreference) => {
    const { type, enabled } = preference;

    setChosen(current => ({ ...current, [type]: enabled }));
    setSavingType(type);

    const saved = await DansshipAPI.notifications
      .updateMyPreference(preference)
      .then(({ ok }) => ok)
      .catch(() => false);

    setSavingType(null);

    if (saved) {
      toast.success(t(`profile:emailPreferences.${enabled ? 'turnedOn' : 'turnedOff'}`));

      return;
    }

    setChosen(current => ({ ...current, [type]: !enabled }));
    toast.error(t('profile:emailPreferences.saveFailed'));
  };

  return (
    <section ref={sectionRef} className='grid gap-4 max-w-[70ch]'>
      <div>
        <h3 className='m-0 text-lg font-medium'>{t('profile:emailPreferences.title')}</h3>
        <p className='m-0 text-sm text-muted-foreground'>{t('profile:emailPreferences.subtitle')}</p>
      </div>

      {preferences.map(({ type, enabled }) => (
        <div key={type} className='flex items-center justify-between gap-4'>
          <div>
            <p className='m-0 font-medium'>{t(`profile:emailPreferences.types.${type}.title`)}</p>
            <p className='m-0 text-sm text-muted-foreground'>
              {t(`profile:emailPreferences.types.${type}.description`)}
            </p>
          </div>
          <Switch
            className='data-[state=unchecked]:bg-gray-500'
            aria-label={t(`profile:emailPreferences.types.${type}.label`)}
            checked={chosen[type] ?? enabled}
            disabled={savingType === type}
            onCheckedChange={next => void save({ type, enabled: next })}
          />
        </div>
      ))}

      {!hasLoaded && !hasFailed && <SpinnerLoader />}

      {hasFailed && (
        <div role='alert' className='flex flex-wrap items-center gap-4'>
          <p className='m-0 text-sm text-muted-foreground'>{t('profile:emailPreferences.loadFailed')}</p>
          <Button variant='text' color='primary' size='small' onClick={() => void reFetch().catch(() => undefined)}>
            {t('profile:emailPreferences.retry')}
          </Button>
        </div>
      )}
    </section>
  );
}
