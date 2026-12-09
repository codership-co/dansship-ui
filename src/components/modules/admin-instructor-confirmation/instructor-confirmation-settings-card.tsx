import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from 'polpo/components';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { LuCircleAlert, LuInfo } from 'react-icons/lu';
import { toast } from 'sonner';
import { z } from 'zod';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@components/ui';
import { useOrPermissions } from '@contexts';
import {
  CONFIRMATION_LEAD_OPTIONS,
  DansshipAPI,
  formatConfirmationLead,
  instructorConfirmationErrorCode,
  type InstructorConfirmationSettingsUpdate,
} from '@core/api';
import { AdminPermissions } from '@core/permissions';
import { formatDateTime } from '@helpers';
import { useCallablePromise, useInstructorConfirmationSettings } from '@hooks';

const leadMinutes = z.coerce.number().int().min(30).max(1440).multipleOf(30);

const settingsSchema = z
  .object({
    morning_lead_minutes: leadMinutes,
    afternoon_lead_minutes: leadMinutes,
    min_students: z.coerce.number().int().min(1),
    wait_until_minutes: leadMinutes,
  })
  // The wait limit must fall after the message goes out (same rule as the API).
  .refine(values => values.wait_until_minutes < Math.min(values.morning_lead_minutes, values.afternoon_lead_minutes), {
    path: ['wait_until_minutes'],
    message: 'WAIT_NOT_BEFORE_LEAD',
  });

type SettingsFormInput = z.input<typeof settingsSchema>;
type SettingsFormValues = z.output<typeof settingsSchema>;

const MINUTES_FIELDS = [
  { name: 'morning_lead_minutes', label: 'morningLead', hint: 'morningHint' },
  {
    name: 'afternoon_lead_minutes',
    label: 'afternoonLead',
    hint: 'afternoonHint',
  },
  { name: 'wait_until_minutes', label: 'waitUntil', hint: 'waitUntilHint' },
] as const;

/** General rule of the instructor daily WhatsApp confirmation (Reportes › Notificaciones). */
export function InstructorConfirmationSettingsCard() {
  const { t, i18n } = useTranslation();
  const canManage = useOrPermissions(AdminPermissions.instructorConfirmationSettings);
  const { settings, error, isLoading, reload } = useInstructorConfirmationSettings(canManage);
  const { call: save, isLoading: isSaving } = useCallablePromise((values: InstructorConfirmationSettingsUpdate) =>
    DansshipAPI.instructorConfirmationAdmin.updateSettings(values),
  );
  const [apiInvalid, setApiInvalid] = useState(false);
  const [apiWaitInvalid, setApiWaitInvalid] = useState(false);
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isDirty, isValid },
  } = useForm<SettingsFormInput, unknown, SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    mode: 'onChange',
    // Follows the loaded settings, so the selects never start without a value.
    values: settings
      ? {
          morning_lead_minutes: settings.morning_lead_minutes,
          afternoon_lead_minutes: settings.afternoon_lead_minutes,
          min_students: settings.min_students,
          wait_until_minutes: settings.wait_until_minutes,
        }
      : undefined,
  });

  if (!canManage) {
    return null;
  }

  const onSubmit = async (values: SettingsFormValues) => {
    setApiInvalid(false);
    setApiWaitInvalid(false);
    const result = await save(values);

    if (!result.ok) {
      const code = instructorConfirmationErrorCode(result.error);

      if (code === 'INSTRUCTOR_CONFIRMATION_WAIT_NOT_BEFORE_LEAD') {
        setApiWaitInvalid(true);
      } else if (code === 'INSTRUCTOR_CONFIRMATION_SETTINGS_INVALID') {
        setApiInvalid(true);
      } else {
        toast.error(t('instructorConfirmation:settings.saveError'));
      }

      return;
    }

    toast.success(t('instructorConfirmation:settings.saved'));
    void reload();
  };

  const showInvalid = apiInvalid || Boolean(errors.min_students);
  const showWaitInvalid = apiWaitInvalid || Boolean(errors.wait_until_minutes);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('instructorConfirmation:settings.title')}</CardTitle>
        <CardDescription>{t('instructorConfirmation:settings.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && !settings ? (
          <div className='flex flex-col gap-3' aria-busy='true'>
            <span className='text-[13px] text-muted-foreground'>{t('instructorConfirmation:settings.loading')}</span>
            <div className='grid gap-5 md:grid-cols-2 lg:grid-cols-4'>
              <div className='h-11 animate-pulse rounded-2xl bg-muted' />
              <div className='h-11 animate-pulse rounded-2xl bg-muted' />
              <div className='h-11 animate-pulse rounded-2xl bg-muted' />
              <div className='h-11 animate-pulse rounded-2xl bg-muted' />
            </div>
          </div>
        ) : error ? (
          <div role='alert' className='flex flex-wrap items-center justify-between gap-3 text-sm text-alert-700'>
            <span>{t('instructorConfirmation:settings.loadError')}</span>
            <Button color='primary' variant='outlined' size='small' type='button' onClick={() => void reload()}>
              {t('instructorConfirmation:settings.retry')}
            </Button>
          </div>
        ) : settings ? (
          <form className='grid gap-5' onSubmit={handleSubmit(onSubmit)}>
            <div className='grid gap-5 md:grid-cols-2 lg:grid-cols-4'>
              {MINUTES_FIELDS.map(field => (
                <div key={field.name} className='grid content-start gap-1.5'>
                  <Label htmlFor={field.name}>{t(`instructorConfirmation:settings.${field.label}`)}</Label>
                  <Controller
                    control={control}
                    name={field.name}
                    render={({ field: controlled }) => (
                      <Select
                        value={controlled.value === undefined ? undefined : String(controlled.value)}
                        onValueChange={value => {
                          // Radix may report '' while the hidden native select mounts.
                          if (!value) return;

                          setApiInvalid(false);
                          setApiWaitInvalid(false);
                          controlled.onChange(Number(value));
                        }}
                      >
                        <SelectTrigger
                          id={field.name}
                          aria-invalid={field.name === 'wait_until_minutes' ? showWaitInvalid : undefined}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CONFIRMATION_LEAD_OPTIONS.map(minutes => (
                            <SelectItem key={minutes} value={String(minutes)}>
                              {formatConfirmationLead(minutes)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <p className='text-[13px] text-muted-foreground'>
                    {t(`instructorConfirmation:settings.${field.hint}`)}
                  </p>
                </div>
              ))}
              <div className='grid content-start gap-1.5'>
                <Label htmlFor='min_students'>{t('instructorConfirmation:settings.minStudents')}</Label>
                <Input
                  id='min_students'
                  type='number'
                  min={1}
                  step={1}
                  inputMode='numeric'
                  aria-invalid={showInvalid}
                  {...register('min_students', {
                    valueAsNumber: true,
                    onChange: () => setApiInvalid(false),
                  })}
                />
                <p className='text-[13px] text-muted-foreground'>
                  {t('instructorConfirmation:settings.minStudentsHint')}
                </p>
              </div>
            </div>

            <div className='flex items-start gap-2.5 rounded-lg bg-info-50 px-3.5 py-3 text-sm text-info-900'>
              <LuInfo className='mt-0.5 size-4.5 shrink-0' aria-hidden />
              <span>{t('instructorConfirmation:settings.help')}</span>
            </div>

            {showWaitInvalid ? (
              <div
                role='alert'
                className='flex items-start gap-2.5 rounded-md border border-alert-300 bg-alert-50 px-3.5 py-3 text-sm text-alert-800'
              >
                <LuCircleAlert className='mt-0.5 size-4.5 shrink-0' aria-hidden />
                <span>{t('errors:codes.INSTRUCTOR_CONFIRMATION_WAIT_NOT_BEFORE_LEAD')}</span>
              </div>
            ) : null}

            {showInvalid ? (
              <div
                role='alert'
                className='flex items-start gap-2.5 rounded-md border border-alert-300 bg-alert-50 px-3.5 py-3 text-sm text-alert-800'
              >
                <LuCircleAlert className='mt-0.5 size-4.5 shrink-0' aria-hidden />
                <span>{t('errors:codes.INSTRUCTOR_CONFIRMATION_SETTINGS_INVALID')}</span>
              </div>
            ) : null}

            <div className='flex flex-col-reverse items-stretch gap-3 border-t border-gray-100 pt-3 sm:flex-row sm:items-center sm:justify-between'>
              <span className='text-[13px] text-muted-foreground'>
                {settings.updated_at
                  ? t('instructorConfirmation:settings.updatedAt', {
                      date: formatDateTime(settings.updated_at, i18n.language),
                    })
                  : null}
              </span>
              <Button
                color='secondary'
                variant='solid'
                size='small'
                type='submit'
                disabled={!isDirty || !isValid || isSaving}
              >
                {t(isSaving ? 'instructorConfirmation:settings.saving' : 'instructorConfirmation:settings.save')}
              </Button>
            </div>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
