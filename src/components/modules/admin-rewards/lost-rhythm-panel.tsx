import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { longDay } from '../rewards';

import { SpinnerLoader } from '@components/loaders';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { DansshipAPI, type LostRhythmPerson } from '@core/api';
import { PageURLS } from '@core/constants';
import { buildRegisteredPhoneWhatsAppLink, colombiaToday, parseCalendarDay } from '@helpers';
import { usePromise } from '@hooks';

/** «Perdieron el ritmo»: people who came every week and stopped, with a WhatsApp to write to them. */
export function LostRhythmPanel() {
  const { t } = useTranslation();
  const { response, isLoading } = usePromise(() => DansshipAPI.rewardsAdmin.getLostRhythm());
  const { response: settingsResponse } = usePromise(() => DansshipAPI.rewardsAdmin.getSettings());
  const people = response?.ok ? (response.data ?? []) : [];
  const days = settingsResponse?.data?.lost_rhythm_days;

  if (isLoading || !response) {
    return (
      <div className='flex justify-center py-8'>
        <SpinnerLoader />
      </div>
    );
  }

  if (!response.ok) {
    return <p className='py-8 text-center text-sm text-muted-foreground'>{t('rewards:admin.loadFailed')}</p>;
  }

  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-4'>
      {days ? (
        <p className='m-0 text-sm text-muted-foreground'>{t('rewards:admin.lost.intro', { count: days })}</p>
      ) : null}
      {people.length ? (
        <div className='rounded-md border border-border bg-white'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('rewards:admin.columns.person')}</TableHead>
                <TableHead>{t('rewards:admin.lost.columns.lastClass')}</TableHead>
                <TableHead>{t('rewards:admin.lost.columns.streak')}</TableHead>
                <TableHead>{t('rewards:admin.lost.columns.remaining')}</TableHead>
                <TableHead>{t('rewards:admin.lost.columns.expires')}</TableHead>
                <TableHead className='text-right'>{t('rewards:admin.columns.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {people.map(person => (
                <LostRhythmRow key={person.user_id} person={person} />
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <p className='py-8 text-center text-sm text-muted-foreground'>{t('rewards:admin.lost.empty')}</p>
      )}
    </div>
  );
}

function LostRhythmRow({ person }: { person: LostRhythmPerson }) {
  const { t } = useTranslation();
  const isExpired = (parseCalendarDay(person.plan_expires_on) ?? colombiaToday()) < colombiaToday();
  const expires = longDay(person.plan_expires_on);
  const link = buildRegisteredPhoneWhatsAppLink(
    person.phone_country_code,
    person.phone_number,
    person.is_minor
      ? t('rewards:admin.lost.messageFor', { name: person.contact_name, student: person.name.split(' ')[0] })
      : t('rewards:admin.lost.message', { name: person.contact_name }),
  );

  return (
    <TableRow>
      <TableCell>
        <Link
          to={PageURLS.admin.userRewards(person.user_id)}
          viewTransition
          className='font-semibold text-primary hover:underline'
        >
          {person.name}
        </Link>
      </TableCell>
      <TableCell>{longDay(person.last_class_on)}</TableCell>
      <TableCell>{t('rewards:streak.weeks', { count: person.streak_weeks })}</TableCell>
      <TableCell>{person.is_unlimited ? t('rewards:admin.lost.unlimited') : person.remaining_classes}</TableCell>
      <TableCell>{isExpired ? t('rewards:admin.lost.expired', { date: expires }) : expires}</TableCell>
      <TableCell className='text-right'>
        {link ? (
          <a href={link} target='_blank' rel='noopener noreferrer'>
            <Button type='button' color='primary' variant='outlined' size='small'>
              {t('rewards:admin.lost.whatsapp')}
            </Button>
          </a>
        ) : null}
      </TableCell>
    </TableRow>
  );
}
