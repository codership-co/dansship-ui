import { useTranslation } from 'react-i18next';

import { RosterPeopleSection } from '../roster';

import { bogotaMomentLabel } from './class-cancellation';

import type { ClassSeatAlertWaiting } from '@core/api';

/** «Esperan cupo»: who asked to be told when a seat opens (ADR-077). Renders nothing when there is nobody. */
export function ClassWaitingForSeatSection({ waiting = [] }: { waiting?: Array<ClassSeatAlertWaiting> }) {
  const { t } = useTranslation();

  return (
    <RosterPeopleSection
      title={t('admin:roster.waitingForSeat.title', { count: waiting.length })}
      description={t('admin:roster.waitingForSeat.note', { count: waiting.length })}
      momentLabel={t('admin:roster.waitingForSeat.activeSince')}
      people={waiting.map(person => ({
        id: person.user_id,
        name: person.full_name || '-',
        email: person.email || '-',
        note: person.guardian_name ? t('admin:roster.waitingForSeat.guardian', { name: person.guardian_name }) : null,
        level: person.class_level,
        moment: bogotaMomentLabel(person.activated_at),
      }))}
    />
  );
}
