import { format } from 'date-fns';

import { DANSSHIP_ERROR_CODE, DansshipAPIError, type RentalSeriesSchedule } from '@core/api';

export const WHOLE_ROOM = '__whole_room__';
export const BOGOTA_OFFSET = '-05:00';

export type StudioRentalHourRange = {
  date: string;
  startHour: number;
  endHour: number;
};

export function formatDateInput(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function toBogotaBoundary(dateValue: string, endOfDay: boolean): string {
  return endOfDay ? `${dateValue}T23:59:59.999${BOGOTA_OFFSET}` : `${dateValue}T00:00:00.000${BOGOTA_OFFSET}`;
}

export function padHour(hour: number): string {
  return String(hour).padStart(2, '0');
}

export function selectionToIso(selection: StudioRentalHourRange): { start_time: string; end_time: string } {
  return {
    start_time: `${selection.date}T${padHour(selection.startHour)}:00:00${BOGOTA_OFFSET}`,
    end_time: `${selection.date}T${padHour(selection.endHour)}:00:00${BOGOTA_OFFSET}`,
  };
}

/** A weekly schedule the API can price; while the form is half filled there is nothing to ask. */
export function isSeriesScheduleComplete(schedule: RentalSeriesSchedule): boolean {
  const isTime = (value: string) => /^\d{2}:\d{2}/.test(value);

  if (!schedule.series_start_date || !isTime(schedule.start_time) || !isTime(schedule.end_time)) return false;

  if (schedule.end_time <= schedule.start_time) return false;

  return schedule.series_end_date
    ? schedule.series_end_date >= schedule.series_start_date
    : Number.isInteger(schedule.occurrence_count) && Number(schedule.occurrence_count) > 0;
}

export function resolveStudioRentalMutationError(
  error: unknown,
  t: (key: string) => string,
  fallbackKey: string,
): string {
  const apiError =
    error instanceof DansshipAPIError
      ? error
      : error && typeof error === 'object' && 'body' in error && (error as DansshipAPIError).body
        ? (error as DansshipAPIError)
        : null;

  if (apiError?.body) {
    const code = String(apiError.body.error_code ?? '');
    const message = String(apiError.body.message ?? '');

    if (
      code === DANSSHIP_ERROR_CODE.STUDIO_RENTAL_LEAD_TIME_REQUIRED ||
      message.toLowerCase().includes('at least 24 hours')
    ) {
      return t('studioRental:toast.leadTimeRequired');
    }

    if (code === DANSSHIP_ERROR_CODE.STUDIO_RENTAL_SLOT_CONFLICT || code === 'AGENDA_ROOM_OCCUPANCY_CONFLICT') {
      return t('studioRental:toast.slotConflict');
    }

    if (code === DANSSHIP_ERROR_CODE.STUDIO_RENTAL_OUTSIDE_AVAILABILITY) {
      return t('studioRental:toast.outsideAvailability');
    }

    if (message.toLowerCase().includes('has not been configured')) {
      return t('studioRental:toast.priceNotConfigured');
    }
  }

  return t(fallbackKey);
}
