import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from 'polpo/components';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';

import { rewardErrorText } from '../rewards';

import { SpinnerLoader } from '@components/loaders';
import { RewardsCard } from '@components/modules/rewards';
import { Checkbox, Input, Label } from '@components/ui';
import { DansshipAPI, type RewardSettings, type UpdateRewardSettingsPayload } from '@core/api';
import { useCallablePromise, usePromise } from '@hooks';

/** Same limits as the API (`RewardSettingsValues`). */
const LIMITS = {
  points_class_attended: [0, 100_000],
  points_class_rated: [0, 100_000],
  points_first_steps: [0, 100_000],
  points_streak: [0, 100_000],
  points_early_renewal: [0, 100_000],
  points_late_cancel: [0, 100_000],
  late_cancel_min_notice_minutes: [0, 10_080],
  points_class_taught: [0, 100_000],
  points_same_day_attendance: [0, 100_000],
  class_points_cost: [1, 1_000_000],
  class_validity_days: [1, 365],
  streak_protection_weeks: [0, 52],
  free_class_grace_days: [0, 365],
} as const;

type FieldName = keyof typeof LIMITS;

const FIELDS = Object.keys(LIMITS) as Array<FieldName>;

const SECTIONS: Array<{
  id: 'student' | 'instructor' | 'redeem' | 'achievements';
  fields: Array<FieldName>;
}> = [
  {
    id: 'student',
    fields: [
      'points_class_attended',
      'points_class_rated',
      'points_streak',
      'points_early_renewal',
      'points_late_cancel',
      'late_cancel_min_notice_minutes',
      'points_first_steps',
    ],
  },
  { id: 'instructor', fields: ['points_class_taught', 'points_same_day_attendance'] },
  { id: 'redeem', fields: ['class_points_cost', 'class_validity_days', 'streak_protection_weeks'] },
  { id: 'achievements', fields: ['free_class_grace_days'] },
];

const isInRange = (name: FieldName, value: string) => {
  const [min, max] = LIMITS[name];

  return /^\d+$/.test(value.trim()) && Number(value) >= min && Number(value) <= max;
};

const settingsSchema = z.object({
  values: z.record(z.enum(FIELDS), z.string()).superRefine((values, context) => {
    FIELDS.filter(name => !isInRange(name, values[name])).forEach(name =>
      context.addIssue({ code: 'custom', path: [name] }),
    );
  }),
  classIds: z.array(z.string()),
});

type SettingsForm = z.infer<typeof settingsSchema>;

const toForm = (settings: RewardSettings): SettingsForm => ({
  values: Object.fromEntries(FIELDS.map(name => [name, String(settings[name])])) as SettingsForm['values'],
  classIds: settings.classes.filter(item => item.is_redeemable).map(item => item.id),
});

/** «Configuración»: what each activity gives, the cost of a class and which classes can be redeemed. */
export function RewardsSettingsForm() {
  const { t, i18n } = useTranslation();
  const { response, isLoading } = usePromise(() => DansshipAPI.rewardsAdmin.getSettings());
  const settings = response?.ok ? response.data : null;
  const { call: save, isLoading: isSaving } = useCallablePromise((payload: UpdateRewardSettingsPayload) =>
    DansshipAPI.rewardsAdmin.updateSettings(payload),
  );
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SettingsForm>({ resolver: zodResolver(settingsSchema) });

  useEffect(() => {
    if (settings) reset(toForm(settings));
  }, [reset, settings]);

  if (!settings) {
    return isLoading || !response ? (
      <div className='flex justify-center py-8'>
        <SpinnerLoader />
      </div>
    ) : (
      <p className='py-8 text-center text-sm text-muted-foreground'>{t('rewards:admin.loadFailed')}</p>
    );
  }

  const submit = async ({ values, classIds }: SettingsForm) => {
    const numbers = Object.fromEntries(FIELDS.map(name => [name, Number(values[name])])) as Record<FieldName, number>;
    const { ok, data, error } = await save({ ...numbers, redeemable_class_ids: classIds });

    if (!ok || !data) {
      toast.error(rewardErrorText(i18n, error, 'rewards:admin.settings.saveFailed'));

      return;
    }

    reset(toForm(data));
    toast.success(t('rewards:admin.settings.saved'));
  };

  return (
    <form noValidate onSubmit={event => void handleSubmit(submit)(event)} className='grid gap-4'>
      <p className='m-0 text-sm text-muted-foreground'>{t('rewards:admin.settings.intro')}</p>

      {SECTIONS.map(section => (
        <RewardsCard key={section.id} contentClassName='gap-4'>
          <h3 className='m-0 text-lg font-semibold'>{t(`rewards:admin.settings.sections.${section.id}`)}</h3>
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
            {section.fields.map(name => (
              <div key={name} className='grid content-end gap-2'>
                <Label htmlFor={name}>
                  {t(`rewards:admin.settings.fields.${name}`, { count: settings.streak_block_weeks })}
                </Label>
                <Input
                  id={name}
                  type='number'
                  min={LIMITS[name][0]}
                  max={LIMITS[name][1]}
                  step={1}
                  aria-invalid={Boolean(errors.values?.[name])}
                  aria-describedby={errors.values?.[name] ? `${name}-error` : undefined}
                  {...register(`values.${name}`)}
                />
                {errors.values?.[name] ? (
                  <p id={`${name}-error`} role='alert' className='m-0 text-sm text-alert-500'>
                    {t('rewards:admin.settings.range', { min: LIMITS[name][0], max: LIMITS[name][1] })}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </RewardsCard>
      ))}

      <RewardsCard>
        <h3 className='m-0 text-lg font-semibold'>{t('rewards:admin.settings.classesTitle')}</h3>
        <p className='m-0 text-sm text-muted-foreground'>{t('rewards:admin.settings.classesHint')}</p>
        <Controller
          control={control}
          name='classIds'
          defaultValue={toForm(settings).classIds}
          render={({ field }) => (
            <div className='grid grid-cols-1 gap-x-4 sm:grid-cols-2'>
              {settings.classes.map(item => (
                <Label key={item.id} className='flex min-h-11 cursor-pointer items-center gap-3 font-normal'>
                  <Checkbox
                    checked={field.value.includes(item.id)}
                    onCheckedChange={checked =>
                      field.onChange(
                        checked === true ? [...field.value, item.id] : field.value.filter(id => id !== item.id),
                      )
                    }
                  />
                  <span>
                    {item.name} <span className='text-muted-foreground'>· {item.class_group_name}</span>
                  </span>
                </Label>
              ))}
            </div>
          )}
        />
      </RewardsCard>

      <p className='m-0 text-sm text-muted-foreground'>{t('rewards:admin.settings.productsHint')}</p>
      <div>
        <Button type='submit' color='primary' variant='solid' disabled={isSaving}>
          {isSaving ? t('rewards:admin.settings.saving') : t('rewards:admin.settings.save')}
        </Button>
      </div>
    </form>
  );
}
