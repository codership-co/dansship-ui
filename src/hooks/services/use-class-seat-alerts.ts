import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { RESUME_REVALIDATE, usePromise } from '../use-promise';

import { useAuth } from '@contexts';
import { DANSSHIP_ERROR_CODE, DansshipAPI, DansshipAPIError } from '@core/api';
import { captureUnexpectedException } from '@core/sentry';

/** Rejections that mean the class on screen is out of date. */
const OUTDATED_CLASS_ERROR_KEYS: Partial<Record<DANSSHIP_ERROR_CODE, string>> = {
  [DANSSHIP_ERROR_CODE.CLASS_SEAT_ALERT_CLASS_NOT_FULL]: 'bookings:seatAlert.classHasSeat',
  [DANSSHIP_ERROR_CODE.CLASS_SEAT_ALERT_CLOSED]: 'bookings:seatAlert.closed',
  [DANSSHIP_ERROR_CODE.BOOKING_ALREADY_BOOKED]: 'errors:codes.BOOKING_ALREADY_BOOKED',
  [DANSSHIP_ERROR_CODE.SCHEDULED_CLASS_NOT_FOUND]: 'bookings:seatAlert.activateFailed',
};

export interface ActivateResult {
  ok: boolean;
  /** The class changed since it was loaded: reload it. */
  isClassOutdated?: boolean;
}

/** «Notificarme» of full classes: the active alerts of the person and of their minors (ADR-077). */
export function useClassSeatAlerts() {
  const { t } = useTranslation();
  const { isAuthenticated, user } = useAuth();
  const userId = user?.id ? String(user.id) : null;
  const { response, reFetch } = usePromise(
    () => DansshipAPI.bookings.getSeatAlerts(),
    isAuthenticated,
    [userId],
    RESUME_REVALIDATE,
  );
  const [isUpdating, setIsUpdating] = useState(false);
  const alerts = useMemo(() => (isAuthenticated ? (response?.data ?? []) : []), [isAuthenticated, response]);

  const reload = useCallback(async () => {
    if (isAuthenticated) {
      await reFetch().catch(() => undefined);
    }
  }, [isAuthenticated, reFetch]);

  /** Active for that attendee or, without one, for anyone in the person's care. */
  const isActive = useCallback(
    (classId: string, attendeeUserId?: string | null) =>
      alerts.some(
        alert => alert.scheduled_class_id === classId && (!attendeeUserId || alert.attendee_user_id === attendeeUserId),
      ),
    [alerts],
  );

  const activate = useCallback(
    async (classId: string, attendeeUserId?: string | null): Promise<ActivateResult> => {
      setIsUpdating(true);

      try {
        const { ok, error } = await DansshipAPI.bookings.activateSeatAlert(classId, attendeeUserId ?? undefined);

        if (ok) {
          await reload();
          toast.success(t('bookings:seatAlert.activated'));

          return { ok: true };
        }

        const errorCode = error instanceof DansshipAPIError ? error.body.error_code : undefined;
        const outdatedKey = errorCode ? OUTDATED_CLASS_ERROR_KEYS[errorCode as DANSSHIP_ERROR_CODE] : undefined;

        if (errorCode === DANSSHIP_ERROR_CODE.CLASS_SEAT_ALERT_CLASS_NOT_FULL) {
          toast.info(t('bookings:seatAlert.classHasSeat'));
        } else {
          toast.error(t(outdatedKey ?? 'bookings:seatAlert.activateFailed'));
        }

        captureUnexpectedException(error, {
          skipIfExpected: 'booking',
          tags: { flow: 'seat_alert.activate', class_id: classId },
        });

        return { ok: false, isClassOutdated: Boolean(outdatedKey) };
      } finally {
        setIsUpdating(false);
      }
    },
    [reload, t],
  );

  const remove = useCallback(
    async (classId: string, attendeeUserId?: string | null) => {
      setIsUpdating(true);

      try {
        const { ok, error } = await DansshipAPI.bookings.removeSeatAlert(classId, attendeeUserId ?? undefined);

        if (!ok) {
          toast.error(t('bookings:seatAlert.removeFailed'));
          captureUnexpectedException(error, {
            skipIfExpected: 'booking',
            tags: { flow: 'seat_alert.remove', class_id: classId },
          });

          return false;
        }

        await reload();
        toast.success(t('bookings:seatAlert.removed'));

        return true;
      } finally {
        setIsUpdating(false);
      }
    },
    [reload, t],
  );

  return { isActive, activate, remove, reload, isUpdating };
}

export type ClassSeatAlerts = ReturnType<typeof useClassSeatAlerts>;
