import { addDays, format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronLeft } from 'react-icons/lu';

import { ClassSlotModal, UNASSIGNED_INSTRUCTOR, type ClassSlotFormValues } from './class-slot-modal';
import { DayWidthControl, DEFAULT_DAY_WIDTH } from './day-width-control';
import { ScheduleCalendar } from './schedule-calendar';
import { TEMPLATE_WEEK, templateClassToScheduled, templateWeekday } from './schedule-days';
import { TemplateNameDialog } from './template-name-dialog';

import { SpinnerLoader } from '@components/loaders';
import {
  type AdminInstructorListItem,
  type ClassDefinition,
  DansshipAPI,
  type Room,
  type ScheduledClass,
  scheduleErrorKey,
} from '@core/api';
import { useDateLocale, usePromise, useScheduleAction } from '@hooks';

export interface ScheduleCatalog {
  rooms: Array<Room>;
  classes: Array<ClassDefinition>;
  instructors: Array<AdminInstructorListItem>;
}

interface TemplateEditorProps extends ScheduleCatalog {
  templateId: string;
  isPhone: boolean;
  onBack: () => void;
}

/** The base week of a template, edited in the same calendar and class form as a real week (ADR-092). */
export function TemplateEditor({ templateId, isPhone, onBack, rooms, classes, instructors }: TemplateEditorProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const { run, isRunning } = useScheduleAction();
  const [dayWidth, setDayWidth] = useState(DEFAULT_DAY_WIDTH);
  const [isRenaming, setIsRenaming] = useState(false);
  const [editing, setEditing] = useState<{ item: ScheduledClass | null; date?: string; time?: string } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { response, isLoading, reFetch } = usePromise(() => DansshipAPI.scheduleTemplatesAdmin.get(templateId), true, [
    templateId,
  ]);
  const template = response?.data?.id === templateId ? response.data : null;
  const scheduled = useMemo(() => template?.classes.map(templateClassToScheduled) ?? [], [template]);
  const roomNames = useMemo(() => new Map(rooms.map(room => [room.id, room.name])), [rooms]);
  const dayOptions = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const date = addDays(parseISO(TEMPLATE_WEEK), index);

        return { value: format(date, 'yyyy-MM-dd'), label: format(date, 'EEEE', { locale }) };
      }),
    [locale],
  );

  const open = (next: NonNullable<typeof editing>) => {
    setSubmitError(null);
    setEditing(next);
  };

  const handleSubmit = async (data: ClassSlotFormValues) => {
    setSubmitError(null);
    const classId = editing?.item?.id;
    const result = await run(
      () =>
        DansshipAPI.scheduleTemplatesAdmin.saveClass(
          templateId,
          {
            weekday: templateWeekday(data.date),
            start_time: data.start_time,
            end_time: data.end_time,
            class_definition_id: data.class_definition_id,
            room_id: data.room_id,
            instructor_id:
              data.instructor_id && data.instructor_id !== UNASSIGNED_INSTRUCTOR ? data.instructor_id : null,
            capacity: data.capacity ?? null,
          },
          classId,
        ),
      {
        success: classId ? 'schedules:classUpdated' : 'schedules:classAdded',
        failed: classId ? 'schedules:classUpdateFailed' : 'schedules:classAddFailed',
      },
    );

    if (result.ok) {
      setEditing(null);
      void reFetch();
    } else {
      setSubmitError(t(scheduleErrorKey(result.error, 'schedules:saveClassError')));
    }
  };

  const handleDelete = async () => {
    const classId = editing?.item?.id;

    if (!classId) return false;

    const { ok } = await run(() => DansshipAPI.scheduleTemplatesAdmin.removeClass(templateId, classId), {
      success: 'schedules:classRemoved',
      failed: 'schedules:classRemoveFailed',
    });

    if (ok) {
      setEditing(null);
      void reFetch();
    }

    return ok;
  };

  const handleActivate = async () => {
    await run(() => DansshipAPI.scheduleTemplatesAdmin.activate(templateId), {
      success: 'schedules:templates.activated',
      failed: 'schedules:templates.failed',
    });
    void reFetch();
  };

  const back = (
    <div>
      <Button color='primary' variant='text' size='small' type='button' onClick={onBack}>
        <LuChevronLeft className='h-4 w-4' aria-hidden />
        {t('schedules:templates.back')}
      </Button>
    </div>
  );

  if (!template) {
    return (
      <div className='grid gap-4'>
        {back}
        {isLoading || !response ? (
          <div className='flex justify-center py-12'>
            <SpinnerLoader />
          </div>
        ) : (
          <p role='alert' className='m-0 text-sm text-muted-foreground'>
            {t(scheduleErrorKey(response.error, 'schedules:templates.loadFailed'))}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className='grid grid-cols-1 gap-4'>
      {back}
      <div className='flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4'>
        <div className='min-w-0'>
          <p className='m-0 font-semibold break-words'>
            {template.name}
            {template.is_active ? (
              <span className='ml-2 rounded-full bg-green-100 px-2 py-1 text-xs font-normal text-green-800'>
                {t('schedules:templates.active')}
              </span>
            ) : null}
          </p>
          <p className='m-0 mt-1 text-xs text-muted-foreground'>{t('schedules:templates.editHelp')}</p>
        </div>
        <div className='flex flex-wrap items-center gap-3'>
          {isPhone ? null : <DayWidthControl width={dayWidth} onChange={setDayWidth} />}
          <Button color='primary' variant='outlined' type='button' onClick={() => setIsRenaming(true)}>
            {t('schedules:templates.rename')}
          </Button>
          {template.is_active ? null : (
            <Button
              color='primary'
              variant='solid'
              type='button'
              disabled={isRunning}
              onClick={() => void handleActivate()}
            >
              {t('schedules:templates.activate')}
            </Button>
          )}
        </div>
      </div>

      <ScheduleCalendar
        isPhone={isPhone}
        weekDate={TEMPLATE_WEEK}
        classes={scheduled}
        roomNames={roomNames}
        dayColumnMinWidth={dayWidth}
        hideDates
        onAdd={(date, time) => open({ item: null, date, time })}
        canOpenClass={() => true}
        onOpenClass={item => open({ item })}
      />

      <ClassSlotModal
        isOpen={editing !== null}
        onClose={() => setEditing(null)}
        onSubmit={handleSubmit}
        onDelete={handleDelete}
        initialData={editing?.item}
        rooms={rooms}
        classes={classes}
        instructors={instructors}
        defaultDate={editing?.date}
        defaultTime={editing?.time}
        dayOptions={dayOptions}
        isLoading={isRunning}
        isDeleting={isRunning}
        submitError={submitError}
        title={t(editing?.item ? 'schedules:templates.editClassTitle' : 'schedules:templates.addClassTitle')}
        deleteDescription={t('schedules:templates.deleteClassConfirm')}
      />

      {isRenaming ? (
        <TemplateNameDialog
          template={template}
          onClose={() => setIsRenaming(false)}
          onSaved={() => {
            setIsRenaming(false);
            void reFetch();
          }}
        />
      ) : null}
    </div>
  );
}
