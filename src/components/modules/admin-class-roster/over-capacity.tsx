import { useTranslation } from 'react-i18next';

import { WarningAlert } from './class-cancellation';

import { Badge } from '@components/ui';
import { DANSSHIP_ERROR_CODE, DansshipAPIError } from '@core/api';

/** Seats of a full class, as the API reports them with BOOKING_CLASS_FULL. */
export interface ClassSeats {
  capacity: number;
  enrolled_count: number;
  seats_needed: number;
}

/**
 * The seats of a «class full» answer, or null for any other error. The admin may confirm it and send the
 * request again with `allow_over_capacity` (ADR-024, addendum 2026-12-26).
 */
export function fullClassSeats(error: unknown): ClassSeats | null {
  if (!(error instanceof DansshipAPIError) || error.body.error_code !== DANSSHIP_ERROR_CODE.BOOKING_CLASS_FULL) {
    return null;
  }

  const details = error.body.details as unknown as Partial<ClassSeats> | null;

  return typeof details?.capacity === 'number' &&
    typeof details.enrolled_count === 'number' &&
    typeof details.seats_needed === 'number'
    ? (details as ClassSeats)
    : null;
}

/** Nothing was saved yet: how full the class is and how it would end if the admin goes on. */
export function OverCapacityWarning({ seats }: { seats: ClassSeats }) {
  const { t } = useTranslation();
  const { capacity, enrolled_count: enrolled, seats_needed: needed } = seats;

  return (
    <WarningAlert
      title={t(enrolled < capacity ? 'admin:roster.overCapacity.notEnoughSeats' : 'admin:roster.overCapacity.full', {
        enrolled,
        capacity,
      })}
      lines={[t('admin:roster.overCapacity.result', { enrolled: enrolled + needed, capacity })]}
    />
  );
}

/** «Sobrecupo», only when there are more people than seats. */
export function OverCapacityBadge({ enrolled, capacity }: { enrolled: number; capacity: number }) {
  const { t } = useTranslation();

  return enrolled > capacity ? (
    <Badge variant='outlineWarning' size='small'>
      {t('admin:roster.overCapacity.badge')}
    </Badge>
  ) : null;
}
