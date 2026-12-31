import { addDays, format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';

import { AdminClassRosterDialog } from '../admin-class-roster';

import { ClassSlotModal, UNASSIGNED_INSTRUCTOR, type ClassSlotFormValues } from './class-slot-modal';
import { DayWidthControl, DEFAULT_DAY_WIDTH } from './day-width-control';
import { GenerateWeekDialog } from './generate-week-dialog';
import { PendingClasses } from './pending-classes';
import { isScheduleBuilderOverlayEvent } from './schedule-builder-events';
import { ScheduleCalendar } from './schedule-calendar';
import { type ScheduleCatalog } from './template-editor';

import { SpinnerLoader } from '@components/loaders';
import { ConfirmDialog } from '@components/modals';
import { useOrPermissions } from '@contexts';
import {
  DANSSHIP_ERROR_CODE,
  DansshipAPI,
  DansshipAPIError,
  type PendingClass,
  type ScheduledClass,
  scheduleErrorKey,
  type ScheduleStatus,
  type ScheduleWeek,
} from '@core/api';
import { AdminPermissions, PERMISSION } from '@core/permissions';
import { addDaysToFormat, cn, colombiaToday, getColombiaWeekRangeUtc, getMonday } from '@helpers';
import { useDateLocale, usePromise, useSchedules, useSpecialDays } from '@hooks';

type RosterView = { kind: 'class' | 'event'; id: string; title?: string };

/** The class form: a saved class, or a new one with what is already known of it. */
interface ClassForm {
  item: ScheduledClass | null;
  date?: string;
  time?: string;
  pending?: { id: string; values: Partial<ClassSlotFormValues> };
}

const STATUS_TONES: Record<ScheduleStatus | 'new', string> = {
  draft: 'bg-yellow-100 text-yellow-800',
  published: 'bg-green-100 text-green-800',
  archived: 'bg-gray-200 text-gray-800',
  new: 'bg-blue-100 text-blue-800',
};

const hasStarted = (item: ScheduledClass) => new Date(item.start_time) <= new Date();

/** What the form of a pending class starts with; whatever is no longer active has to be chosen again. */
function pendingFormValues(item: PendingClass, instructorIds: Set<string | null>): Partial<ClassSlotFormValues> {
  const start = new Date(item.start_time);

  return {
    class_definition_id: item.reason === 'class_inactive' ? '' : item.class_definition_id,
    room_id: item.reason === 'room_inactive' ? '' : item.room_id,
    instructor_id:
      item.instructor_id && instructorIds.has(item.instructor_id) ? item.instructor_id : UNASSIGNED_INSTRUCTOR,
    date: format(start, 'yyyy-MM-dd'),
    start_time: format(start, 'HH:mm'),
    end_time: format(new Date(item.end_time), 'HH:mm'),
    capacity: item.capacity,
  };
}

interface ScheduleWeeksTabProps extends ScheduleCatalog {
  isPhone: boolean;
  /** The Monday (yyyy-MM-dd). */
  week: string;
  onWeekChange: (week: string) => void;
}

/** «Semanas»: one week at a time, from its draft to its publication. */
export function ScheduleWeeksTab({ isPhone, week, onWeekChange, rooms, classes, instructors }: ScheduleWeeksTabProps) {
  const { t } = useTranslation();
  const canCancelPublishedClass = useOrPermissions([PERMISSION.SCHEDULED_CLASS_CANCEL]);
  const canManageFullSchedule = useOrPermissions([PERMISSION.SCHEDULE_MANAGE]);
  const canEditDraftSchedule = useOrPermissions([PERMISSION.SCHEDULE_DRAFT_CREATE, PERMISSION.SCHEDULE_MANAGE]);
  const canEditPublishedClass = useOrPermissions([PERMISSION.SCHEDULED_CLASS_UPDATE]);
  const canViewRoster = useOrPermissions(AdminPermissions.bookings);
  const [form, setForm] = useState<ClassForm | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isPublishConfirmOpen, setIsPublishConfirmOpen] = useState(false);
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [rosterView, setRosterView] = useState<RosterView | null>(null);
  const [dayWidth, setDayWidth] = useState(DEFAULT_DAY_WIDTH);

  const {
    weeks,
    weekId,
    activeWeekDetail,
    isLoadingWeeks,
    isLoadingWeekDetails,
    publishWeek,
    addClass,
    updateClass,
    editPublishedClass,
    cancelPublishedClass,
    removeClass,
    generateWeek,
    dropPendingClass,
    isPublishing,
    isCreatingClass,
    isUpdatingClass,
    isEditingPublishedClass,
    isCancellingPublishedClass,
    isRemovingClass,
    isDroppingPending,
    reFetchWeekDetails,
  } = useSchedules({ weekStartDate: week });
  const { startAt, endAt } = getColombiaWeekRangeUtc(week);
  const { response: agendaEvents } = usePromise(
    () => DansshipAPI.schedulesAdmin.getAgendaEvents({ start_at: startAt, end_at: endAt }),
    true,
    [week],
  );
  const { specialDays } = useSpecialDays(week, addDaysToFormat(week, 6));
  const roomNames = useMemo(() => new Map(rooms.map(room => [room.id, room.name])), [rooms]);

  const weekSummary = weeks.find(item => item.week_start_date === week);
  const status = activeWeekDetail?.status ?? weekSummary?.status;
  const isDraft = status === 'draft';
  const isPublished = status === 'published';
  const isArchived = status === 'archived';
  const canMutateWeek = !isArchived && (isPublished ? canManageFullSchedule : canEditDraftSchedule);
  const isFutureWeek = week > getMonday(colombiaToday());
  const canGenerate = canEditDraftSchedule && isFutureWeek && !isPublished && !isArchived;
  const canPublish = isDraft && canManageFullSchedule;
  const weekClasses = activeWeekDetail?.classes ?? [];
  const pending = isDraft ? (activeWeekDetail?.pending_classes ?? []) : [];
  const overlayEvents = (agendaEvents?.data ?? []).filter(isScheduleBuilderOverlayEvent);

  /** Published and archived weeks cancel a class (soft); a draft deletes it, even once its time passes. */
  const isPublishedEdit = Boolean(form?.item) && (isPublished || isArchived);
  const isPastClass = isPublishedEdit && Boolean(form?.item && hasStarted(form.item));
  /** Past classes of published or archived weeks open in cancel-only mode (retroactive cancel). */
  const canOpenPastClass = (isPublished || isArchived) && canCancelPublishedClass;

  const canOpenClass = (item: ScheduledClass) => {
    if (hasStarted(item) && (isPublished || isArchived)) return canOpenPastClass;

    if (isArchived) return false;

    return isPublished ? canEditPublishedClass || canCancelPublishedClass : canEditDraftSchedule;
  };

  const openForm = (next: ClassForm) => {
    setSubmitError(null);
    setForm(next);
  };

  const handleAdd = (date: string, time: string) => {
    if (new Date(`${date}T${time}:00`) > new Date()) {
      openForm({ item: null, date, time });
    }
  };

  const handleOpenClass = (item: ScheduledClass) => {
    if (canOpenClass(item)) {
      void reFetchWeekDetails();
      openForm({ item });
    }
  };

  const saveClass = async (data: ClassSlotFormValues) => {
    const details = {
      room_id: data.room_id,
      instructor_id: data.instructor_id && data.instructor_id !== UNASSIGNED_INSTRUCTOR ? data.instructor_id : null,
      capacity: data.capacity || undefined,
    };
    const full = {
      ...details,
      class_definition_id: data.class_definition_id,
      start_time: new Date(`${data.date}T${data.start_time}:00`).toISOString(),
      end_time: new Date(`${data.date}T${data.end_time}:00`).toISOString(),
    };

    if (!form?.item) {
      return addClass(form?.pending ? { ...full, pending_class_id: form.pending.id } : full);
    }

    const { id, has_active_bookings: hasBookings } = form.item;
    const saveAsPublished = () => editPublishedClass(weekId, id, hasBookings ? details : full);

    if (isPublished) {
      return saveAsPublished();
    }

    const result = await updateClass(weekId, id, full);
    // Somebody published the week meanwhile.
    const wasPublished =
      result.error instanceof DansshipAPIError &&
      result.error.body.error_code === DANSSHIP_ERROR_CODE.INVALID_SCHEDULE_STATE;

    return wasPublished ? saveAsPublished() : result;
  };

  const handleSubmit = async (data: ClassSlotFormValues) => {
    setSubmitError(null);

    try {
      const result = await saveClass(data);

      if (result.ok) {
        setForm(null);
      } else {
        setSubmitError(t(scheduleErrorKey(result.error, 'schedules:saveClassError')));
      }
    } catch (error) {
      setSubmitError(t(scheduleErrorKey(error, 'schedules:saveClassError')));
    }
  };

  /** Resolves false when the cancellation failed, so the modal keeps the admin's note. */
  const handleDelete = async (options?: {
    cancellationNote?: string | null;
    returnClassCredits?: boolean;
  }): Promise<boolean> => {
    if (!form?.item) return false;

    if (isPublishedEdit) {
      const cancelled = await cancelPublishedClass(weekId, form.item.id, {
        cancellation_note: options?.cancellationNote ?? null,
        return_class_credits: options?.returnClassCredits ?? true,
      });

      if (!cancelled) return false;
    } else {
      await removeClass(weekId, form.item.id);
    }

    setForm(null);

    return true;
  };

  const handlePublish = async () => {
    if (!activeWeekDetail) return;

    await publishWeek(activeWeekDetail.id, activeWeekDetail.generated_at ?? null);
    setIsPublishConfirmOpen(false);
  };

  if (isLoadingWeeks && weeks.length === 0) {
    return (
      <div className='flex justify-center py-12'>
        <SpinnerLoader />
      </div>
    );
  }

  const statusPill = (
    <span
      className={cn(
        'inline-block rounded-full px-3 py-1 text-xs font-bold',
        !isPhone && 'uppercase',
        STATUS_TONES[status ?? 'new'],
      )}
    >
      {t(`schedules:weekStatus.${status ?? 'new'}`)}
    </span>
  );
  const origin = activeWeekDetail ? <WeekOrigin week={activeWeekDetail} centered={isPhone} /> : null;
  const generateButton = canGenerate ? (
    <Button color='primary' variant='outlined' type='button' onClick={() => setIsGenerateOpen(true)}>
      {t('schedules:generate.button')}
    </Button>
  ) : null;
  const publishButton = canPublish ? (
    <Button
      color='primary'
      variant='solid'
      type='button'
      onClick={() => setIsPublishConfirmOpen(true)}
      disabled={isPublishing || !activeWeekDetail}
    >
      {t(isPhone ? 'schedules:publish' : 'schedules:publishSchedule')}
    </Button>
  ) : null;

  return (
    <div className='grid grid-cols-1 gap-4'>
      {isPhone ? (
        <>
          <WeekNavigator week={week} onWeekChange={onWeekChange} isPhone status={statusPill} />
          {origin}
          {generateButton || publishButton ? (
            <div className='grid auto-cols-fr grid-flow-col gap-2 [&_button]:min-h-11 [&_button]:w-full'>
              {generateButton}
              {publishButton}
            </div>
          ) : null}
        </>
      ) : (
        <div className='flex flex-wrap items-center justify-between gap-3 bg-gray-50 p-4 rounded-lg border border-gray-200'>
          <div>
            <span className='font-semibold text-gray-700 mr-4'>{t('schedules:statusLabel')}</span>
            {statusPill}
            {origin}
          </div>
          <div className='flex flex-wrap items-center gap-3'>
            <DayWidthControl width={dayWidth} onChange={setDayWidth} />
            {generateButton}
            {publishButton}
          </div>
        </div>
      )}

      {isLoadingWeekDetails && !activeWeekDetail ? (
        <div className='flex justify-center py-12'>
          <SpinnerLoader />
        </div>
      ) : (
        <>
          {canEditDraftSchedule ? (
            <PendingClasses
              pending={pending}
              isFoldable={isPhone}
              isBusy={isDroppingPending}
              onAdd={item =>
                openForm({
                  item: null,
                  pending: {
                    id: item.id,
                    values: pendingFormValues(item, new Set(instructors.map(person => person.id))),
                  },
                })
              }
              onDrop={item => void dropPendingClass(weekId, item.id)}
            />
          ) : null}
          <ScheduleCalendar
            isPhone={isPhone}
            weekDate={week}
            classes={weekClasses}
            events={overlayEvents}
            roomNames={roomNames}
            dayColumnMinWidth={dayWidth}
            specialDays={specialDays ?? undefined}
            scheduleStatus={status}
            onAdd={canMutateWeek ? handleAdd : undefined}
            canOpenClass={canOpenClass}
            isClassLocked={item => Boolean(item.is_cancelled) || ((isPublished || isArchived) && hasStarted(item))}
            onOpenClass={handleOpenClass}
            allowPastClassClick={canOpenPastClass}
            onViewRoster={
              canViewRoster ? (target, title) => setRosterView({ ...target, title: title || undefined }) : undefined
            }
          />
        </>
      )}

      <ClassSlotModal
        isOpen={form !== null}
        onClose={() => setForm(null)}
        onSubmit={handleSubmit}
        initialData={form?.item}
        rooms={rooms}
        classes={classes}
        instructors={instructors}
        defaultDate={form?.date}
        defaultTime={form?.time}
        prefill={form?.pending?.values}
        dateRange={{ min: week, max: addDaysToFormat(week, 6) }}
        isLoading={isCreatingClass || isUpdatingClass || isEditingPublishedClass}
        onDelete={handleDelete}
        isDeleting={isRemovingClass || isCancellingPublishedClass}
        submitError={submitError}
        isPublishedEdit={isPublishedEdit}
        isPastClass={isPastClass}
        canCancelPublishedClass={canCancelPublishedClass}
        canSave={!isPastClass && (!isPublished || canEditPublishedClass)}
      />

      <ConfirmDialog
        open={isPublishConfirmOpen}
        onOpenChange={setIsPublishConfirmOpen}
        onConfirm={handlePublish}
        title={t('schedules:publishTitle')}
        description={
          <>
            {t('schedules:publishConfirm')}
            {pending.length > 0 ? (
              <span className='mt-3 block rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900'>
                {t('schedules:publishPending', { count: pending.length })}
              </span>
            ) : null}
          </>
        }
        confirmLabel={t('schedules:publish')}
        cancelLabel={t('common:cancel')}
        loadingLabel={t('schedules:publishing')}
        isLoading={isPublishing}
      />

      {isGenerateOpen ? (
        <GenerateWeekDialog
          weekStart={week}
          draftClassCount={isDraft && (weekClasses.length > 0 || pending.length > 0) ? weekClasses.length : null}
          onClose={() => setIsGenerateOpen(false)}
          onGenerate={generateWeek}
        />
      ) : null}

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

/** Where a generated draft came from. Renders nothing for a week built by hand. */
function WeekOrigin({ week, centered }: { week: ScheduleWeek; centered: boolean }) {
  const { t } = useTranslation();
  const locale = useDateLocale();

  if (!week.generation_source || !week.generated_at) {
    return null;
  }

  return (
    <p className={cn('m-0 text-xs text-muted-foreground', centered ? 'text-center' : 'mt-1.5')}>
      {t(`schedules:origin.${week.generation_source}`, {
        name: week.generated_template_name,
        date: format(new Date(week.generated_at), 'EEEE d MMM', { locale }),
      })}
    </p>
  );
}

interface WeekNavigatorProps {
  week: string;
  onWeekChange: (week: string) => void;
  isPhone?: boolean;
  /** Shown under the dates on a phone. */
  status?: ReactNode;
}

export function WeekNavigator({ week, onWeekChange, isPhone = false, status }: WeekNavigatorProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const start = parseISO(week);
  const end = addDays(start, 6);
  const startFormat = start.getMonth() === end.getMonth() ? 'd' : 'd MMM';
  const label = isPhone
    ? `${format(start, startFormat)} – ${format(end, 'd MMM yyyy', { locale })}`
    : `${t('schedules:weekOf')} ${format(start, 'd MMM yyyy', { locale })}`;

  return (
    <div className='flex items-center justify-between gap-4 md:justify-end'>
      <Button
        color='primary'
        variant='outlined'
        forIcon
        type='button'
        aria-label={t('schedules:previousWeek')}
        onClick={() => onWeekChange(addDaysToFormat(week, -7))}
      >
        <LuChevronLeft className='h-4 w-4' />
      </Button>
      <div className={isPhone ? 'grid justify-items-center gap-1' : 'min-w-60'}>
        <p className='m-0 text-center text-lg font-medium'>{label}</p>
        {status}
      </div>
      <Button
        color='primary'
        variant='outlined'
        forIcon
        type='button'
        aria-label={t('schedules:nextWeek')}
        onClick={() => onWeekChange(addDaysToFormat(week, 7))}
      >
        <LuChevronRight className='h-4 w-4' />
      </Button>
    </div>
  );
}
