import { useTranslation } from 'react-i18next';

import { RosterPeopleSection } from '../roster';

import { bogotaMomentLabel } from './class-cancellation';

import { type RosterStudent } from '@core/api';
import { rosterStudentName } from '@helpers';

/** «Reservas canceladas»: who no longer holds a seat (ADR-024, addendum 2026-12-30). */
export function CancelledBookingsSection({ bookings }: { bookings: Array<RosterStudent> }) {
  const { t } = useTranslation();

  return (
    <RosterPeopleSection
      title={t('admin:roster.cancelledBookings.title', { count: bookings.length })}
      description={t('admin:roster.cancelledBookings.note')}
      momentLabel={t('admin:roster.cancelledBookings.when')}
      people={bookings.map(booking => ({
        id: booking.id,
        name: rosterStudentName(booking),
        email: booking.user_email || '-',
        level: booking.class_level,
        moment: booking.cancelled_at ? bogotaMomentLabel(booking.cancelled_at) : '-',
      }))}
    />
  );
}
