import { zodResolver } from '@hookform/resolvers/zod';
import { addMinutes, format, isValid, parse, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useEffect, useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { LuCircleCheck, LuOctagonAlert, LuLoaderCircle } from 'react-icons/lu';
import { z } from 'zod';

import { type CancelClassChoice, CancelClassDialog } from './cancel-class-dialog';
import { TIME_OPTIONS } from './schedule-days';

import { ConfirmDialog } from '@components/modals';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@components/ui';
import { ScheduledClass, AdminInstructorListItem, Room, ClassDefinition, DansshipAPI } from '@core/api';
import { usePromise } from '@hooks';

import type { TFunction } from 'i18next';

const getOneHourAfter = (time: string): string => {
  const [hours, minutes] = time.split(':').map(Number);
  const dateObj = new Date();
  dateObj.setHours(hours, minutes, 0, 0);

  return format(addMinutes(dateObj, 60), 'HH:mm');
};

/** The select cannot hold an empty value. */
export const UNASSIGNED_INSTRUCTOR = '__tba__';

const TIME_FORMAT = /^([01]\d|2[0-3]):([0-5]\d)$/;

const createClassSlotSchema = (t: TFunction) =>
  z
    .object({
      class_definition_id: z.string().min(1, t('validation:selectClass')),
      room_id: z.string().min(1, t('validation:selectRoom')),
      instructor_id: z.string().optional().default(''),
      date: z.string().min(1, t('validation:dateRequired')),
      start_time: z.string().regex(TIME_FORMAT, t('validation:timeFormatRequired')),
      end_time: z.string().regex(TIME_FORMAT, t('validation:timeFormatRequired')),
      capacity: z.preprocess(
        value => (value === '' || value === null || value === undefined ? undefined : Number(value)),
        z.number().int().min(1, t('validation:capacityMinOne')).optional(),
      ),
    })
    .refine(data => data.start_time < data.end_time, {
      message: t('validation:endTimeAfterStart'),
      path: ['end_time'],
    });

export type ClassSlotFormValues = z.infer<ReturnType<typeof createClassSlotSchema>>;

interface ClassSlotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: ClassSlotFormValues) => Promise<void> | void;
  /** Resolve `false` when deletion/cancellation failed to keep the confirmation open. */
  onDelete?: (options?: Partial<CancelClassChoice>) => Promise<boolean | void> | boolean | void;
  initialData?: ScheduledClass | null;
  // Options
  rooms: Array<Room>;
  classes: Array<ClassDefinition>;
  instructors: Array<AdminInstructorListItem>;
  defaultDate?: string;
  defaultTime?: string;
  isLoading?: boolean;
  isDeleting?: boolean;
  submitError?: string | null;
  /** When true, the modal restricts edits to room, instructor, and capacity only */
  isPublishedEdit?: boolean;
  canCancelPublishedClass?: boolean;
  /** When false, hide the save action (e.g. cancel-only viewers of published classes) */
  canSave?: boolean;
  /** The class already happened: fields are read-only and only cancellation is offered */
  isPastClass?: boolean;
  /** Values of a class that is not saved yet, such as one the draft could not create. */
  prefill?: Partial<ClassSlotFormValues> | null;
  /** The days to choose from instead of a date: a template has weekdays (ADR-092). */
  dayOptions?: Array<{ value: string; label: string }>;
  /** Days (yyyy-MM-dd) the date can take, both inclusive. */
  dateRange?: { min: string; max: string };
  title?: string;
  deleteDescription?: string;
}

export function ClassSlotModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  rooms,
  classes,
  instructors,
  defaultDate,
  defaultTime,
  isLoading,
  onDelete,
  isDeleting,
  submitError,
  isPublishedEdit = false,
  canCancelPublishedClass = false,
  canSave = true,
  isPastClass = false,
  prefill,
  dayOptions,
  dateRange,
  title,
  deleteDescription,
}: ClassSlotModalProps) {
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const { t } = useTranslation();
  const schema = useMemo(() => createClassSlotSchema(t), [t]);
  const isCancelled = Boolean(initialData?.is_cancelled);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ClassSlotFormValues>({
    resolver: zodResolver(schema) as any, // eslint-disable-line @typescript-eslint/no-explicit-any
    defaultValues: {
      class_definition_id: '',
      room_id: '',
      instructor_id: UNASSIGNED_INSTRUCTOR,
      date: defaultDate || '',
      start_time: defaultTime || '09:00',
      end_time: getOneHourAfter(defaultTime || '09:00'),
    },
  });

  const watchClassDefId = watch('class_definition_id');
  const watchStartTime = watch('start_time');
  const watchEndTime = watch('end_time');
  const watchDate = watch('date');
  const watchInstructorId = watch('instructor_id');
  const watchRoomId = watch('room_id');
  const watchCapacity = watch('capacity');
  const selectedClassDefinition = classes.find(cls => cls.id === watchClassDefId);
  const selectedRoom = rooms.find(room => room.id === watchRoomId);

  const effectiveCapacity = useMemo(() => {
    if (typeof watchCapacity === 'number' && !Number.isNaN(watchCapacity)) {
      return watchCapacity;
    }

    return selectedClassDefinition?.max_participants ?? null;
  }, [watchCapacity, selectedClassDefinition]);

  const selectedDateStr = watchDate || defaultDate;
  const isDateValid = selectedDateStr && isValid(parseISO(selectedDateStr));

  const { response: availabilityData, isLoading: isLoadingAvailability } = usePromise(
    () => DansshipAPI.instructorsAdmin.getAdminAvailability(watchInstructorId),
    Boolean(watchInstructorId && watchInstructorId !== UNASSIGNED_INSTRUCTOR),
    [watchInstructorId],
  );

  const availabilityStatus = useMemo(() => {
    if (!availabilityData?.data || !isDateValid || !watchStartTime || !watchEndTime) return null;

    let dayOfWeek = parseISO(selectedDateStr).getDay() - 1;

    if (dayOfWeek === -1) dayOfWeek = 6;

    const daySlots = availabilityData.data.slots.filter(s => s.day_of_week === dayOfWeek);

    if (daySlots.length === 0)
      return {
        isAvailable: false,
        message: t('instructor:availability.noAvailabilityForDay'),
      };

    const formatTime = (t: string) => t.substring(0, 5);

    const isAvailable = daySlots.some(slot => {
      return formatTime(slot.start_time) <= watchStartTime && formatTime(slot.end_time) >= watchEndTime;
    });

    if (isAvailable) {
      return {
        isAvailable: true,
        message: t('instructor:availability.available'),
      };
    }

    return {
      isAvailable: false,
      message: t('instructor:availability.notAvailableTime', {
        slots: daySlots.map(s => `${formatTime(s.start_time)} - ${formatTime(s.end_time)}`).join(', '),
      }),
    };
  }, [availabilityData, isDateValid, selectedDateStr, watchStartTime, watchEndTime, t]);

  const updateEndTime = (startTime: string, classDefinitionId: string) => {
    const definition = classes.find(item => item.id === classDefinitionId);

    if (definition && startTime) {
      const start = parse(startTime, 'HH:mm', new Date());
      setValue('end_time', format(addMinutes(start, definition.duration_minutes), 'HH:mm'), { shouldValidate: true });
    }
  };

  /** Choosing a class proposes its duration and room. Only then: opening a saved class must not change it. */
  const handleClassChange = (classDefinitionId: string) => {
    setValue('class_definition_id', classDefinitionId, { shouldValidate: true });
    updateEndTime(watchStartTime, classDefinitionId);

    const roomType = classes.find(item => item.id === classDefinitionId)?.default_room_type?.toLowerCase();
    const matchRoom = roomType ? rooms.find(room => room.room_type?.toLowerCase() === roomType) : undefined;

    if (matchRoom) {
      setValue('room_id', matchRoom.id, { shouldValidate: true });
    }
  };

  const handleStartChange = (startTime: string) => {
    setValue('start_time', startTime, { shouldValidate: true });
    updateEndTime(startTime, watchClassDefId);
  };

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        // parse the ISO strings back into local dates and times for the form
        const localStartDate = new Date(initialData.start_time);
        const localEndDate = new Date(initialData.end_time);

        reset({
          class_definition_id: initialData.class_definition_id,
          room_id: initialData.room_id,
          instructor_id: initialData.instructor_id || UNASSIGNED_INSTRUCTOR,
          date: format(localStartDate, 'yyyy-MM-dd'),
          start_time: format(localStartDate, 'HH:mm'),
          end_time: format(localEndDate, 'HH:mm'),
          capacity: initialData.capacity,
        });
      } else {
        reset({
          class_definition_id: '',
          room_id: '',
          instructor_id: UNASSIGNED_INSTRUCTOR,
          date: defaultDate || '',
          start_time: defaultTime || '09:00',
          end_time: getOneHourAfter(defaultTime || '09:00'),
          capacity: undefined,
          ...prefill,
        });
      }
    }
  }, [isOpen, initialData, defaultDate, defaultTime, prefill, reset]);

  useEffect(() => {
    if (!isOpen) {
      setIsDeleteConfirmOpen(false);
    }
  }, [isOpen]);

  const isBusy = Boolean(isLoading || isDeleting);
  const isReadOnlyCancelled = isPublishedEdit && isCancelled;
  const isPublishedScheduleLocked = isPublishedEdit && Boolean(initialData?.has_active_bookings);

  const handleDelete = async (choice?: CancelClassChoice) => {
    if (!onDelete) return;

    const succeeded = await onDelete(
      isPublishedEdit
        ? { cancellationNote: choice?.cancellationNote ?? null, returnClassCredits: choice?.returnClassCredits ?? true }
        : undefined,
    );

    if (succeeded !== false) setIsDeleteConfirmOpen(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className='flex max-h-[90vh] max-w-md flex-col gap-4 overflow-hidden'>
        <DialogHeader className='shrink-0'>
          <DialogTitle>
            {title ??
              (isPublishedEdit
                ? t('schedules:editPublishedClass')
                : initialData
                  ? t('schedules:editClass')
                  : t('schedules:scheduleNewClass'))}
          </DialogTitle>
        </DialogHeader>

        {isPublishedEdit && !isReadOnlyCancelled && (
          <div className='shrink-0 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800'>
            {isPastClass
              ? t('schedules:pastClassInfo')
              : isPublishedScheduleLocked
                ? t('schedules:publishedEditInfo')
                : t('schedules:publishedEditEmptyInfo')}
          </div>
        )}

        {isReadOnlyCancelled && (
          <div className='shrink-0 rounded-md border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-700'>
            <p className='m-0 font-medium'>{t('schedules:classCancelledBadge')}</p>
            {initialData?.cancellation_note ? (
              <p className='m-0 mt-1 text-gray-600'>{initialData.cancellation_note}</p>
            ) : null}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className='flex min-h-0 flex-1 flex-col'>
          <div className='min-h-0 flex-1 overflow-y-auto pr-1'>
            <fieldset disabled={isPastClass} className='min-w-0 space-y-4'>
              <div className='space-y-2'>
                <Label>{t('schedules:class')}</Label>
                <Select value={watchClassDefId} onValueChange={handleClassChange} disabled={isPublishedScheduleLocked}>
                  <SelectTrigger>
                    <SelectValue placeholder={t('schedules:selectClassCatalog')} />
                  </SelectTrigger>
                  <SelectContent>
                    {classes
                      .filter(c => c.is_active)
                      .map(c => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name} ({c.duration_minutes}m • {c.max_participants})
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                {errors.class_definition_id && (
                  <p className='text-sm text-alert-500'>{errors.class_definition_id.message}</p>
                )}
              </div>

              <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                <div className='min-w-0 space-y-2'>
                  <Label>{t('schedules:room')}</Label>
                  <Select
                    value={watch('room_id')}
                    onValueChange={val => setValue('room_id', val, { shouldValidate: true })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t('schedules:selectRoom')} />
                    </SelectTrigger>
                    <SelectContent>
                      {rooms
                        .filter(r => r.is_active)
                        .map(r => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.name} ({r.room_type ? `${r.room_type} • ` : ''}Max {r.capacity})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  {errors.room_id && <p className='text-sm text-alert-500'>{errors.room_id.message}</p>}
                </div>

                <div className='space-y-2'>
                  <Label>{t('schedules:instructor')}</Label>
                  <Select
                    value={watchInstructorId || UNASSIGNED_INSTRUCTOR}
                    onValueChange={val => setValue('instructor_id', val, { shouldValidate: true })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t('schedules:selectInstructor')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={UNASSIGNED_INSTRUCTOR}>{t('schedules:instructorTBA')}</SelectItem>
                      {instructors
                        .filter(i => i.id !== null)
                        .map(i => (
                          <SelectItem key={i.id} value={i.id ?? ''}>
                            {i.full_name?.trim() || i.email}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>

                  {watchInstructorId && watchInstructorId !== UNASSIGNED_INSTRUCTOR && isLoadingAvailability && (
                    <div className='flex items-center text-xs text-muted-foreground mt-1'>
                      <LuLoaderCircle className='w-3 h-3 mr-1 animate-spin' />
                      {t('instructor:availability.checking')}
                    </div>
                  )}

                  {watchInstructorId &&
                    watchInstructorId !== UNASSIGNED_INSTRUCTOR &&
                    !isLoadingAvailability &&
                    availabilityStatus && (
                      <div
                        className={`flex items-start text-xs mt-1 ${availabilityStatus.isAvailable ? 'text-green-600' : 'text-amber-600'}`}
                      >
                        {availabilityStatus.isAvailable ? (
                          <LuCircleCheck className='w-3 h-3 mr-1 shrink-0 mt-0.5' />
                        ) : (
                          <LuOctagonAlert className='w-3 h-3 mr-1 shrink-0 mt-0.5' />
                        )}
                        <span>{availabilityStatus.message}</span>
                      </div>
                    )}

                  {errors.instructor_id && <p className='text-sm text-alert-500'>{errors.instructor_id.message}</p>}
                </div>
              </div>

              <div className='space-y-2'>
                <Label htmlFor='date'>{t(dayOptions ? 'common:day' : 'common:date')}</Label>
                {dayOptions ? (
                  <Select value={watchDate} onValueChange={val => setValue('date', val, { shouldValidate: true })}>
                    <SelectTrigger id='date'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {dayOptions.map(day => (
                        <SelectItem key={day.value} value={day.value}>
                          {day.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id='date'
                    type='date'
                    min={dateRange?.min}
                    max={dateRange?.max}
                    {...register('date')}
                    disabled={isPublishedScheduleLocked}
                  />
                )}
                {errors.date && <p className='text-sm text-alert-500'>{errors.date.message}</p>}
              </div>

              <div className='grid grid-cols-2 gap-4'>
                <div className='space-y-2'>
                  <Label>{t('schedules:startTime')}</Label>
                  <Select
                    value={watch('start_time')}
                    onValueChange={handleStartChange}
                    disabled={isPublishedScheduleLocked}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t('schedules:selectStartTime')} />
                    </SelectTrigger>
                    <SelectContent>
                      {TIME_OPTIONS.map(time => (
                        <SelectItem key={time} value={time}>
                          {time}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.start_time && <p className='text-sm text-alert-500'>{errors.start_time.message}</p>}
                </div>

                <div className='space-y-2'>
                  <Label>{t('schedules:endTime')}</Label>
                  <Select
                    value={watch('end_time')}
                    onValueChange={val => setValue('end_time', val, { shouldValidate: true })}
                    disabled={isPublishedScheduleLocked}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t('schedules:selectEndTime')} />
                    </SelectTrigger>
                    <SelectContent>
                      {TIME_OPTIONS.map(time => (
                        <SelectItem key={time} value={time}>
                          {time}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.end_time && <p className='text-sm text-alert-500'>{errors.end_time.message}</p>}
                </div>
              </div>

              <div className='space-y-2'>
                <Label htmlFor='capacity'>{t('schedules:capacityOverride')}</Label>

                <div className='grid grid-cols-2 gap-4'>
                  <div className='space-y-1'>
                    <p className='text-xs text-muted-foreground'>{t('schedules:classCapacity')}</p>
                    <Input
                      id='class_capacity_display'
                      type='number'
                      value={selectedClassDefinition?.max_participants ?? ''}
                      readOnly
                      disabled
                      placeholder={t('schedules:selectClassForCapacity')}
                    />
                  </div>

                  <div className='space-y-1'>
                    <p className='text-xs text-muted-foreground'>{t('schedules:roomCapacity')}</p>
                    <Input
                      id='room_capacity_display'
                      type='number'
                      value={selectedRoom?.capacity ?? ''}
                      readOnly
                      disabled
                      placeholder='—'
                    />
                  </div>
                </div>

                <Input
                  id='capacity'
                  type='number'
                  min={1}
                  placeholder={t('schedules:leaveBlankDefault')}
                  {...register('capacity')}
                />
                {errors.capacity && <p className='text-sm text-alert-500'>{errors.capacity.message}</p>}

                <div className='rounded-md border border-border bg-muted/40 px-3 py-2 text-sm'>
                  <span className='font-medium'>{t('schedules:effectiveCapacity')}: </span>
                  <span>{effectiveCapacity ?? '—'}</span>
                </div>

                <p className='text-xs text-gray-500'>
                  {selectedClassDefinition
                    ? t('schedules:capacityDefaultHelp', { max: selectedClassDefinition.max_participants })
                    : t('schedules:capacityDefaultHelpGeneric')}
                </p>
                <p className='text-xs text-gray-500'>{t('schedules:capacityEffectiveHelp')}</p>
              </div>
            </fieldset>
          </div>

          {submitError ? (
            <p
              role='alert'
              className='m-0 mt-4 shrink-0 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive'
            >
              {submitError}
            </p>
          ) : null}

          <div className='flex shrink-0 flex-wrap items-center justify-between gap-2 border-t pt-4 mt-4'>
            {initialData && !isReadOnlyCancelled && (!isPublishedEdit || canCancelPublishedClass) ? (
              <Button
                color='alert'
                variant='solid'
                type='button'
                onClick={() => setIsDeleteConfirmOpen(true)}
                disabled={isBusy}
              >
                {isPublishedEdit ? t('schedules:cancelClass') : t('schedules:deleteClass')}
              </Button>
            ) : (
              <span />
            )}

            <div className='ml-auto flex flex-wrap justify-end gap-2'>
              <Button color='primary' variant='outlined' type='button' onClick={onClose} disabled={isBusy}>
                {t('common:cancel')}
              </Button>
              {!isReadOnlyCancelled && !isPastClass && canSave && (
                <Button color='primary' variant='solid' type='submit' disabled={isBusy}>
                  {isLoading ? t('common:saving') : t('schedules:saveClass')}
                </Button>
              )}
            </div>
          </div>
        </form>

        {isPublishedEdit ? (
          <CancelClassDialog
            open={isDeleteConfirmOpen}
            onOpenChange={setIsDeleteConfirmOpen}
            onConfirm={handleDelete}
            isCancelling={isDeleting}
            isPastClass={isPastClass}
          />
        ) : (
          <ConfirmDialog
            open={isDeleteConfirmOpen}
            onOpenChange={setIsDeleteConfirmOpen}
            onConfirm={() => {
              void handleDelete();
            }}
            title={t('schedules:deleteClassTitle')}
            description={deleteDescription ?? t('schedules:deleteClassConfirm')}
            confirmLabel={isDeleting ? t('common:deleting') : t('common:delete')}
            cancelLabel={t('common:keep')}
            confirmVariant='destructive'
            isLoading={isDeleting}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
