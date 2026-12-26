import { addWeeks, format, startOfWeek, subWeeks } from 'date-fns';
import { Button } from 'polpo/components';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';

import { SectionHeading } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { ConfirmDialog } from '@components/modals';
import { AdminClassRosterDialog, ClassSlotModal, CopyWeekDialog, ScheduleGrid } from '@components/modules';
import { isScheduleBuilderOverlayEvent } from '@components/modules/schedules/schedule-builder-events';
import { FEATURE_FLAG, SecurityGuard, useOrPermissions } from '@contexts';
import { DANSSHIP_ERROR_CODE, DansshipAPI, DansshipAPIError, ScheduledClass, type ScheduleWeek } from '@core/api';
import { PageURLS } from '@core/constants';
import { AdminPermissions, PERMISSION } from '@core/permissions';
import { useClasses, useDateLocale, usePromise, useRooms, useSchedules } from '@hooks';

interface ClassSlotFormData {
  class_definition_id: string;
  room_id: string;
  instructor_id: string;
  date: string;
  start_time: string;
  end_time: string;
  capacity?: number;
}

const UNASSIGNED_INSTRUCTOR = '__tba__';

type RosterView = { kind: 'class' | 'event'; id: string; title?: string };

function resolveInstructorId(instructorId: string): string | null {
  if (!instructorId || instructorId === UNASSIGNED_INSTRUCTOR) {
    return null;
  }

  return instructorId;
}

function toUtcWeekRange(weekStartDate: string) {
  const [year, month, day] = weekStartDate.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 7);

  return {
    startAt: start.toISOString(),
    endAt: end.toISOString(),
  };
}

function AdminScheduleBuilderPage() {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const canCancelPublishedClass = useOrPermissions([PERMISSION.SCHEDULED_CLASS_CANCEL]);
  const canManageFullSchedule = useOrPermissions([PERMISSION.SCHEDULE_MANAGE]);
  const canEditDraftSchedule = useOrPermissions([PERMISSION.SCHEDULE_DRAFT_CREATE, PERMISSION.SCHEDULE_MANAGE]);
  const canEditPublishedClass = useOrPermissions([PERMISSION.SCHEDULED_CLASS_UPDATE]);
  const canViewRoster = useOrPermissions(AdminPermissions.bookings);
  const [currentDate, setCurrentDate] = useState<Date>(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPublishConfirmOpen, setIsPublishConfirmOpen] = useState(false);
  const [isCopyWeekOpen, setIsCopyWeekOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ScheduledClass | null>(null);
  const [rosterView, setRosterView] = useState<RosterView | null>(null);
  const [defaultSlot, setDefaultSlot] = useState<{ date: string; time: string } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [dayColumnMinWidth, setDayColumnMinWidth] = useState<number>(150);

  const selectedWeekDate = format(currentDate, 'yyyy-MM-dd');

  // Data hooks
  const {
    weeks,
    weekId: selectedWeekId,
    activeWeekDetail,
    isLoadingWeeks,
    isLoadingWeekDetails,
    publishWeek,
    addClass,
    updateClass,
    editPublishedClass,
    cancelPublishedClass,
    removeClass,
    copyWeekToNext,
    isPublishing,
    isCreatingClass,
    isUpdatingClass,
    isEditingPublishedClass,
    isCancellingPublishedClass,
    isRemovingClass,
    isCopyingWeek,
    reFetchWeekDetails,
  } = useSchedules({ weekStartDate: selectedWeekDate });
  const weekObj = useMemo(() => weeks.find(w => w.week_start_date === selectedWeekDate), [weeks, selectedWeekDate]);
  const destinationWeekStart = useMemo(
    () => format(addWeeks(startOfWeek(new Date(), { weekStartsOn: 1 }), 1), 'yyyy-MM-dd'),
    [],
  );
  const { rooms } = useRooms();
  const { classes } = useClasses();

  // Use admin instructors endpoint and normalize response for the select component.
  const { response: instructors } = usePromise(() => DansshipAPI.instructorsAdmin.getInstructors());

  // Calculate the current active week
  const weekStatus = activeWeekDetail?.status ?? weekObj?.status;
  const isPublished = weekStatus === 'published';
  const isArchived = weekStatus === 'archived';
  const canMutateCurrentWeek = isPublished ? canManageFullSchedule : canEditDraftSchedule;

  const { response: agendaEvents } = usePromise(
    () =>
      DansshipAPI.schedulesAdmin.getAgendaEvents({
        start_at: toUtcWeekRange(selectedWeekDate).startAt,
        end_at: toUtcWeekRange(selectedWeekDate).endAt,
      }),
    true,
    [selectedWeekDate],
  );

  /** Returns true when the given date+hour slot is already in the past */
  const isSlotInPast = (date: string, hour: number): boolean => {
    const slotDate = new Date(`${date}T${hour.toString().padStart(2, '0')}:00:00`);

    return slotDate <= new Date();
  };

  /** Returns true when the given class has already started */
  const isClassInPast = (cls: ScheduledClass): boolean => {
    return new Date(cls.start_time) <= new Date();
  };

  // Handlers
  const handleSlotClick = (date: string, hour: number) => {
    if (isArchived || !canMutateCurrentWeek) return;

    if (isSlotInPast(date, hour)) return;

    setEditingClass(null);
    setSubmitError(null);
    setDefaultSlot({ date, time: `${hour.toString().padStart(2, '0')}:00` });
    setIsModalOpen(true);
  };

  const handleAddAtSameTime = (date: string, time: string) => {
    if (isArchived || !canMutateCurrentWeek) return;

    const [h] = time.split(':').map(Number);

    if (isSlotInPast(date, h)) return;

    setEditingClass(null);
    setSubmitError(null);
    setDefaultSlot({ date, time });
    setIsModalOpen(true);
  };

  /** Past classes of published/archived weeks open in cancel-only mode (retroactive cancel). */
  const canOpenPastClass = (isPublished || isArchived) && canCancelPublishedClass;

  const canOpenUpcomingClass = (): boolean => {
    if (isArchived) return false;

    if (isPublished) return canEditPublishedClass || canCancelPublishedClass;

    return canEditDraftSchedule;
  };

  const handleClassClick = (cls: ScheduledClass) => {
    const canOpen = isClassInPast(cls) ? canOpenPastClass : canOpenUpcomingClass();

    if (!canOpen) return;

    void reFetchWeekDetails();
    setEditingClass(cls);
    setSubmitError(null);
    setDefaultSlot(null);
    setIsModalOpen(true);
  };

  const getScheduleSubmitErrorMessage = (error: DansshipAPIError): string => {
    if (error.body.error_code === DANSSHIP_ERROR_CODE.SCHEDULE_ROOM_OVERLAP_CONFLICT) {
      return t('schedules:conflictRoom');
    }

    if (error.body.error_code === DANSSHIP_ERROR_CODE.SCHEDULE_INSTRUCTOR_OVERLAP_CONFLICT) {
      return t('schedules:conflictInstructor');
    }

    return t('schedules:saveClassError');
  };

  const handleModalSubmit = async (data: ClassSlotFormData) => {
    try {
      setSubmitError(null);

      // Convert local date and time back to UTC ISO string for backend
      const startIso = new Date(`${data.date}T${data.start_time}:00`).toISOString();
      const endIso = new Date(`${data.date}T${data.end_time}:00`).toISOString();

      if (editingClass) {
        const canFullyEdit = !editingClass.has_active_bookings;
        const publishedPayload = canFullyEdit
          ? {
              class_definition_id: data.class_definition_id,
              room_id: data.room_id,
              instructor_id: resolveInstructorId(data.instructor_id),
              start_time: startIso,
              end_time: endIso,
              capacity: data.capacity || undefined,
            }
          : {
              room_id: data.room_id,
              instructor_id: resolveInstructorId(data.instructor_id),
              capacity: data.capacity || undefined,
            };

        if (isPublished) {
          const { ok } = await editPublishedClass(selectedWeekId, editingClass.id, publishedPayload);

          if (!ok) {
            setSubmitError(t('schedules:saveClassError'));

            return;
          }
        } else {
          const payload = {
            class_definition_id: data.class_definition_id,
            room_id: data.room_id,
            instructor_id: resolveInstructorId(data.instructor_id),
            start_time: startIso,
            end_time: endIso,
            capacity: data.capacity || undefined,
          };
          const draftResult = await updateClass(selectedWeekId, editingClass.id, payload);

          if (!draftResult.ok) {
            const shouldRetryAsPublished =
              draftResult.error instanceof DansshipAPIError &&
              draftResult.error.body.error_code === DANSSHIP_ERROR_CODE.INVALID_SCHEDULE_STATE;

            if (!shouldRetryAsPublished) {
              setSubmitError(getScheduleSubmitErrorMessage(draftResult.error as DansshipAPIError));

              return;
            }

            const { ok } = await editPublishedClass(selectedWeekId, editingClass.id, publishedPayload);

            if (!ok) {
              setSubmitError(t('schedules:saveClassError'));

              return;
            }
          }
        }
      } else {
        const payload = {
          class_definition_id: data.class_definition_id,
          room_id: data.room_id,
          instructor_id: resolveInstructorId(data.instructor_id),
          start_time: startIso,
          end_time: endIso,
          capacity: data.capacity || undefined,
        };
        const created = await addClass(payload);

        if (!created) {
          setSubmitError(t('schedules:saveClassError'));

          return;
        }
      }

      setIsModalOpen(false);
      setSubmitError(null);
    } catch (error) {
      setSubmitError(getScheduleSubmitErrorMessage(error as DansshipAPIError));
    }
  };

  /** Published/archived weeks cancel (soft); draft weeks delete, even once the class time passes. */
  const isPublishedEditMode = editingClass !== null && (isPublished || isArchived);
  const isEditingPastClass = editingClass !== null && isPublishedEditMode && isClassInPast(editingClass);

  /** Resolves false when the cancellation failed, so the modal keeps the admin's note. */
  const handleDeleteClass = async (options?: {
    cancellationNote?: string | null;
    returnClassCredits?: boolean;
  }): Promise<boolean> => {
    if (!editingClass) return false;

    if (isPublishedEditMode) {
      const cancelled = await cancelPublishedClass(selectedWeekId, editingClass.id, {
        cancellation_note: options?.cancellationNote ?? null,
        return_class_credits: options?.returnClassCredits ?? true,
      });

      if (!cancelled) return false;
    } else {
      await removeClass(selectedWeekId, editingClass.id);
    }

    setIsModalOpen(false);
    setEditingClass(null);
    setSubmitError(null);

    return true;
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setSubmitError(null);
  };

  const handlePublish = () => {
    if (!weekObj) return;

    setIsPublishConfirmOpen(true);
  };

  const handleConfirmPublish = async () => {
    if (!weekObj) return;

    await publishWeek(weekObj.id);
    setIsPublishConfirmOpen(false);
  };

  const handleCopyWeekSuccess = (week: ScheduleWeek) => {
    const [year, month, day] = week.week_start_date.split('-').map(Number);
    setCurrentDate(startOfWeek(new Date(year, month - 1, day), { weekStartsOn: 1 }));
  };

  if (isLoadingWeeks) {
    return (
      <div className='flex justify-center py-12 pt-20'>
        <SpinnerLoader />
      </div>
    );
  }

  return (
    <div className='max-w-350 mx-auto py-8 px-4 pt-20'>
      <div className='mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between'>
        <SectionHeading
          className='mb-0'
          title={t('schedules:builderTitle')}
          subtitle={t('schedules:builderSubtitle')}
        />
        <div className='flex items-center justify-between gap-4 md:justify-end'>
          <Button color='primary' variant='outlined' forIcon onClick={() => setCurrentDate(subWeeks(currentDate, 1))}>
            <LuChevronLeft className='h-4 w-4' />
          </Button>
          <div className='text-lg font-medium w-48 text-center'>
            {t('schedules:weekOf')} {format(currentDate, 'd MMM yyyy', { locale })}
          </div>
          <Button color='primary' variant='outlined' forIcon onClick={() => setCurrentDate(addWeeks(currentDate, 1))}>
            <LuChevronRight className='h-4 w-4' />
          </Button>
        </div>
      </div>

      {isLoadingWeekDetails ? (
        <div className='flex justify-center py-12'>
          <SpinnerLoader />
        </div>
      ) : (
        <div className='space-y-4'>
          <div className='flex flex-wrap items-center justify-between gap-3 bg-gray-50 p-4 rounded-lg border border-gray-200'>
            <div>
              <span className='font-semibold text-gray-700 mr-4'>{t('schedules:statusLabel')}</span>
              <span
                className={`px-3 py-1 rounded-full text-xs uppercase font-bold
                ${weekStatus === 'draft' ? 'bg-yellow-100 text-yellow-800' : ''}
                ${weekStatus === 'published' ? 'bg-green-100 text-green-800' : ''}
                ${weekStatus === 'archived' ? 'bg-gray-200 text-gray-800' : ''}
                ${!weekStatus ? 'bg-blue-100 text-blue-800' : ''}
              `}
              >
                {t(`schedules:weekStatus.${weekStatus ?? 'new'}`)}
              </span>
            </div>

            <div className='flex flex-wrap items-center gap-3'>
              <div className='flex items-center gap-2'>
                <span className='text-xs font-medium text-gray-600'>{t('schedules:dayWidth')}</span>
                <Button
                  color='primary'
                  variant='outlined'
                  size='small'
                  type='button'
                  onClick={() => setDayColumnMinWidth(prev => Math.max(150, prev - 20))}
                >
                  -
                </Button>
                <span className='w-14 text-center text-xs text-gray-700'>{dayColumnMinWidth}px</span>
                <Button
                  color='primary'
                  variant='outlined'
                  size='small'
                  type='button'
                  onClick={() => setDayColumnMinWidth(prev => Math.min(280, prev + 20))}
                >
                  +
                </Button>
              </div>

              {canEditDraftSchedule && (
                <Button color='primary' variant='outlined' type='button' onClick={() => setIsCopyWeekOpen(true)}>
                  {t('schedules:copyWeek.button')}
                </Button>
              )}

              {weekStatus === 'draft' && canManageFullSchedule && (
                <Button color='primary' variant='solid' onClick={handlePublish} disabled={isPublishing}>
                  {t('schedules:publishSchedule')}
                </Button>
              )}
            </div>
          </div>

          <ScheduleGrid
            weekDate={selectedWeekDate}
            classes={activeWeekDetail?.classes || []}
            events={(agendaEvents?.data ?? []).filter(isScheduleBuilderOverlayEvent)}
            onSlotClick={handleSlotClick}
            allowPastClassClick={canOpenPastClass}
            onClassClick={selectedClass => {
              if ('event_type' in selectedClass) {
                return;
              }

              handleClassClick(selectedClass);
            }}
            onAddAtTime={!isArchived && canMutateCurrentWeek ? handleAddAtSameTime : undefined}
            onViewRoster={
              canViewRoster
                ? target => {
                    if (target.kind === 'class') {
                      const scheduledClass = (activeWeekDetail?.classes || []).find(cls => cls.id === target.id);
                      setRosterView({
                        kind: 'class',
                        id: target.id,
                        title: scheduledClass?.class_definition?.name,
                      });

                      return;
                    }

                    const agendaEvent = (agendaEvents?.data ?? []).find(
                      event =>
                        event.event_type === 'workshop' &&
                        (event.metadata?.event_id === target.id || event.source_id === target.id),
                    );
                    setRosterView({
                      kind: 'event',
                      id: target.id,
                      title: agendaEvent?.metadata?.title,
                    });
                  }
                : undefined
            }
            dayColumnMinWidth={dayColumnMinWidth}
            scheduleStatus={weekStatus}
          />
        </div>
      )}

      {/* Modal is rendered outside the loop */}
      <ClassSlotModal
        isOpen={isModalOpen}
        onClose={handleModalClose}
        onSubmit={handleModalSubmit}
        initialData={editingClass}
        rooms={rooms}
        classes={classes}
        instructors={instructors?.data ?? []}
        defaultDate={defaultSlot?.date}
        defaultTime={defaultSlot?.time}
        isLoading={isCreatingClass || isUpdatingClass || isEditingPublishedClass}
        onDelete={handleDeleteClass}
        isDeleting={isRemovingClass || isCancellingPublishedClass}
        submitError={submitError}
        isPublishedEdit={isPublishedEditMode}
        isPastClass={isEditingPastClass}
        canCancelPublishedClass={canCancelPublishedClass}
        canSave={!isEditingPastClass && (!isPublished || canEditPublishedClass)}
      />

      <ConfirmDialog
        open={isPublishConfirmOpen}
        onOpenChange={setIsPublishConfirmOpen}
        onConfirm={handleConfirmPublish}
        title={t('schedules:publishTitle')}
        description={t('schedules:publishConfirm')}
        confirmLabel={t('schedules:publish')}
        isLoading={isPublishing}
      />

      <CopyWeekDialog
        open={isCopyWeekOpen}
        onOpenChange={setIsCopyWeekOpen}
        weeks={weeks}
        destinationWeekStart={destinationWeekStart}
        defaultSourceWeekId={selectedWeekId || undefined}
        isLoading={isCopyingWeek}
        onConfirm={copyWeekToNext}
        onSuccess={handleCopyWeekSuccess}
      />

      <AdminClassRosterDialog
        kind={rosterView?.kind ?? 'class'}
        id={rosterView?.id ?? ''}
        title={rosterView?.title}
        open={Boolean(rosterView)}
        onOpenChange={open => {
          if (!open) {
            setRosterView(null);
          }
        }}
      />
    </div>
  );
}

export const SecureAdminScheduleBuilderPage = SecurityGuard(AdminScheduleBuilderPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: AdminPermissions.scheduleBuilder,
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
