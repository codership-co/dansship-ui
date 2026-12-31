import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';

import { ProfileDialog } from './profile-dialog';

import { SpinnerLoader } from '@components/loaders';
import { Switch } from '@components/ui';
import { type NotificationPreferencesState } from '@hooks';

/** Groups of the notices everyone gets. To let people turn one off, the API adds it to their preferences. */
const TEAM_GROUPS = ['taughtClasses', 'paymentDocuments'];
const ALWAYS_GROUPS = ['bookings', 'plans', 'wallet', 'events', 'rentals', 'family', 'doorCode'];

interface NotificationsDialogProps {
  notifications: NotificationPreferencesState;
  isTeam: boolean;
  onClose: () => void;
}

/** What the person can turn off (ADR-084), and what always reaches them. */
export function NotificationsDialog({ notifications, isTeam, onClose }: NotificationsDialogProps) {
  const { t } = useTranslation();
  const { preferences, hasLoaded, hasFailed, savingType, save, retry } = notifications;
  const groups = [...(isTeam ? TEAM_GROUPS : []), ...ALWAYS_GROUPS];

  return (
    <ProfileDialog
      title={t('profile:notifications.title')}
      description={t('profile:notifications.subtitle')}
      onClose={onClose}
    >
      <section className='grid'>
        <h3 className='m-0 font-title text-lg font-bold tracking-normal text-primary'>
          {t('profile:notifications.choose')}
        </h3>
        {preferences.map(({ type, enabled }) => (
          <div key={type} className='flex min-h-15 items-center justify-between gap-4 py-3'>
            <div>
              <p className='m-0 text-[15px] font-semibold'>{t(`profile:emailPreferences.types.${type}.title`)}</p>
              <p className='m-0 text-sm text-muted-foreground'>
                {t(`profile:emailPreferences.types.${type}.description`)}
              </p>
            </div>
            <Switch
              className='data-[state=unchecked]:bg-gray-500'
              aria-label={t(`profile:emailPreferences.types.${type}.label`)}
              checked={enabled}
              disabled={savingType === type}
              onCheckedChange={next => void save({ type, enabled: next })}
            />
          </div>
        ))}

        {!hasLoaded && !hasFailed && <SpinnerLoader />}

        {hasFailed && (
          <div role='alert' className='flex flex-wrap items-center gap-4 py-3'>
            <p className='m-0 text-sm text-muted-foreground'>{t('profile:emailPreferences.loadFailed')}</p>
            <Button variant='text' color='primary' size='small' onClick={retry}>
              {t('profile:emailPreferences.retry')}
            </Button>
          </div>
        )}
      </section>

      <section className='grid'>
        <h3 className='m-0 font-title text-lg font-bold tracking-normal text-primary'>
          {t('profile:notifications.always')}
        </h3>
        <ul className='m-0 grid list-none divide-y divide-border p-0'>
          {groups.map(group => (
            <li key={group} className='py-3'>
              <p className='m-0 text-[15px] font-semibold'>{t(`profile:notifications.groups.${group}.title`)}</p>
              <p className='m-0 text-sm text-muted-foreground'>
                {t(`profile:notifications.groups.${group}.description`)}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </ProfileDialog>
  );
}
