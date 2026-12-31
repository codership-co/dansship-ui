import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { useCallablePromise } from '../use-callable-promise';
import { RESUME_REVALIDATE, usePromise } from '../use-promise';

import {
  AddClassPayload,
  cancelClassErrorKey,
  DansshipAPI,
  DansshipAPIError,
  DANSSHIP_ERROR_CODE,
  type CancelPublishedClassPayload,
  type EditPublishedClassPayload,
  type GenerateWeekPayload,
  scheduleErrorKey,
  type UpdateClassPayload,
} from '@core/api';

interface UseSchedulesOptions {
  weekStartDate?: string;
}

export const useSchedules = ({ weekStartDate }: UseSchedulesOptions = {}) => {
  const { t } = useTranslation();

  const {
    response: weeks,
    isLoading: isLoadingWeeks,
    reFetch: reFetchWeeks,
  } = usePromise(() => DansshipAPI.schedulesAdmin.getWeeks(), true, [], RESUME_REVALIDATE);

  const weekId = useMemo(() => {
    if (!weekStartDate) {
      return '';
    }

    return weeks?.data?.find(week => week.week_start_date === weekStartDate)?.id ?? '';
  }, [weekStartDate, weeks]);

  const {
    response: weekDetails,
    isLoading: isLoadingWeekDetails,
    reFetch: reFetchWeekDetails,
  } = usePromise(() => DansshipAPI.schedulesAdmin.getWeekDetail(weekId), weekId !== '', [weekId], RESUME_REVALIDATE);

  const loadedWeek = weekDetails?.data ?? null;
  const activeWeekDetail = loadedWeek?.id === weekId ? loadedWeek : null;

  const { call: publishWeekPromise, isLoading: isPublishing } = useCallablePromise(
    (targetWeekId: string, generatedAt: string | null) =>
      DansshipAPI.schedulesAdmin.publishWeek(targetWeekId, generatedAt),
  );
  const { call: addClassPromise, isLoading: isAdding } = useCallablePromise((payload: AddClassPayload) =>
    DansshipAPI.schedulesAdmin.addClass(payload),
  );
  const { call: updateClassPromise, isLoading: isUpdating } = useCallablePromise(
    (targetWeekId: string, classId: string, payload: UpdateClassPayload) =>
      DansshipAPI.schedulesAdmin.updateClass(targetWeekId, classId, payload),
  );
  const { call: removeClassPromise, isLoading: isRemoving } = useCallablePromise(
    (targetWeekId: string, classId: string) => DansshipAPI.schedulesAdmin.removeClass(targetWeekId, classId),
  );
  const { call: editPublishedClassPromise, isLoading: isEditing } = useCallablePromise(
    (targetWeekId: string, classId: string, payload: EditPublishedClassPayload) =>
      DansshipAPI.schedulesAdmin.editPublishedClass(targetWeekId, classId, payload),
  );
  const { call: cancelPublishedClassPromise, isLoading: isCanceling } = useCallablePromise(
    (targetWeekId: string, classId: string, payload: CancelPublishedClassPayload) =>
      DansshipAPI.schedulesAdmin.cancelPublishedClass(targetWeekId, classId, payload),
  );
  const { call: generateWeekPromise, isLoading: isGenerating } = useCallablePromise((payload: GenerateWeekPayload) =>
    DansshipAPI.schedulesAdmin.generateWeek(payload),
  );
  const { call: dropPendingPromise, isLoading: isDroppingPending } = useCallablePromise(
    (targetWeekId: string, pendingClassId: string) =>
      DansshipAPI.schedulesAdmin.dropPendingClass(targetWeekId, pendingClassId),
  );

  const refreshScheduleData = useCallback(async () => {
    await reFetchWeeks();

    if (weekId) {
      await reFetchWeekDetails();
    }
  }, [reFetchWeekDetails, reFetchWeeks, weekId]);

  const publishWeek = useCallback(
    async (targetWeekId: string, generatedAt: string | null) => {
      const { ok, data, error } = await publishWeekPromise(targetWeekId, generatedAt);

      if (ok) {
        toast.success(t('schedules:publishedSuccess'));
      } else {
        toast.error(t(scheduleErrorKey(error, 'schedules:publishFailed')));
      }

      await refreshScheduleData();

      return data;
    },
    [t, publishWeekPromise, refreshScheduleData],
  );
  const addClass = useCallback(
    async (payload: AddClassPayload) => {
      const result = await addClassPromise(payload);

      if (result.ok) {
        toast.success(t('schedules:classAdded'));
        await refreshScheduleData();
      } else {
        toast.error(t('schedules:classAddFailed'));
      }

      return result;
    },
    [t, addClassPromise, refreshScheduleData],
  );
  const updateClass = useCallback(
    async (targetWeekId: string, classId: string, payload: UpdateClassPayload) => {
      const result = await updateClassPromise(targetWeekId, classId, payload);

      if (result.ok) {
        toast.success(t('schedules:classUpdated'));
        await refreshScheduleData();
      } else if (
        !(result.error instanceof DansshipAPIError) ||
        result.error.body.error_code !== DANSSHIP_ERROR_CODE.INVALID_SCHEDULE_STATE
      ) {
        toast.error(t('schedules:classUpdateFailed'));
      }

      return result;
    },
    [t, updateClassPromise, refreshScheduleData],
  );
  const removeClass = useCallback(
    async (targetWeekId: string, classId: string) => {
      const { ok, data } = await removeClassPromise(targetWeekId, classId);

      if (ok) {
        toast.success(t('schedules:classRemoved'));
        await refreshScheduleData();
      } else {
        toast.error(t('schedules:classRemoveFailed'));
      }

      return data;
    },
    [t, removeClassPromise, refreshScheduleData],
  );
  const editPublishedClass = useCallback(
    async (targetWeekId: string, classId: string, payload: EditPublishedClassPayload) => {
      const result = await editPublishedClassPromise(targetWeekId, classId, payload);

      if (result.ok) {
        toast.success(t('schedules:classUpdated'));
        await refreshScheduleData();
      } else {
        toast.error(t('schedules:classUpdateFailed'));
      }

      return result;
    },
    [t, editPublishedClassPromise, refreshScheduleData],
  );
  const cancelPublishedClass = useCallback(
    async (targetWeekId: string, classId: string, payload: CancelPublishedClassPayload = {}) => {
      const { ok, data, error } = await cancelPublishedClassPromise(targetWeekId, classId, payload);

      if (ok) {
        toast.success(t('schedules:classCancelled'));
        await refreshScheduleData();
      } else {
        toast.error(t(cancelClassErrorKey(error)));
      }

      return data;
    },
    [t, cancelPublishedClassPromise, refreshScheduleData],
  );
  const generateWeek = useCallback(
    async (payload: GenerateWeekPayload) => {
      const result = await generateWeekPromise(payload);

      if (result.ok) {
        const hasPending = Boolean(result.data?.pending_classes?.length);
        toast.success(t(hasPending ? 'schedules:generate.successPending' : 'schedules:generate.success'));
        await refreshScheduleData();
      }

      return result;
    },
    [t, generateWeekPromise, refreshScheduleData],
  );
  const dropPendingClass = useCallback(
    async (targetWeekId: string, pendingClassId: string) => {
      const { ok, error } = await dropPendingPromise(targetWeekId, pendingClassId);

      if (ok) {
        toast.success(t('schedules:pending.dropped'));
      } else {
        toast.error(t(scheduleErrorKey(error, 'schedules:pending.dropFailed')));
      }

      await refreshScheduleData();
    },
    [t, dropPendingPromise, refreshScheduleData],
  );

  return {
    weeks: weeks?.data ?? [],
    weekId,
    isLoadingWeeks,
    activeWeekDetail,
    isLoadingWeekDetails,
    publishWeek,
    addClass,
    updateClass,
    removeClass,
    editPublishedClass,
    cancelPublishedClass,
    generateWeek,
    dropPendingClass,
    isPublishing,
    isCreatingClass: isAdding,
    isUpdatingClass: isUpdating,
    isEditingPublishedClass: isEditing,
    isCancellingPublishedClass: isCanceling,
    isRemovingClass: isRemoving,
    isGenerating,
    isDroppingPending,
    reFetchWeeks,
    reFetchWeekDetails,
  };
};
