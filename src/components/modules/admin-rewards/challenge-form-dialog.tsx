import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { rewardErrorText } from '../rewards';

import {
  Checkbox,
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
import {
  DansshipAPI,
  type AdminRewardChallenge,
  type ChallengeGoalType,
  type RedeemableClass,
  type RewardChallengePayload,
} from '@core/api';
import { toColombiaDateKey } from '@helpers';
import { useCallablePromise } from '@hooks';

export type ChallengeFormTarget = { mode: 'create' } | { mode: 'edit' | 'duplicate'; challenge: AdminRewardChallenge };

interface ChallengeFormDialogProps {
  /** Null keeps it closed. */
  target: ChallengeFormTarget | null;
  /** Active classes, for «los tipos de clase que elijas». */
  classes: Array<RedeemableClass>;
  onClose: () => void;
  onSaved: (mode: ChallengeFormTarget['mode']) => void;
}

/** Create, edit or duplicate a challenge. */
export function ChallengeFormDialog({ target, classes, onClose, onSaved }: ChallengeFormDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={target !== null} onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent aria-describedby={undefined} className='max-h-[95dvh] overflow-y-auto sm:max-w-xl'>
        <DialogHeader>
          <DialogTitle>{t(`rewards:admin.challenges.form.${target?.mode ?? 'create'}Title`)}</DialogTitle>
        </DialogHeader>
        {target ? <ChallengeForm target={target} classes={classes} onClose={onClose} onSaved={onSaved} /> : null}
      </DialogContent>
    </Dialog>
  );
}

const GOAL_TYPES: Array<ChallengeGoalType> = ['classes', 'distinct_classes', 'selected_classes', 'consecutive_weeks'];

/** Same limits as the API (`ChallengeWrite`). */
const MAX = { name: 80, description: 300, goal: 1_000, points: 100_000 };

interface FormValues {
  name: string;
  description: string;
  goalType: ChallengeGoalType;
  goal: string;
  startsOn: string;
  endsOn: string;
  points: string;
  classIds: Array<string>;
}

const EMPTY: FormValues = {
  name: '',
  description: '',
  goalType: 'classes',
  goal: '',
  startsOn: '',
  endsOn: '',
  points: '',
  classIds: [],
};

const isWholeNumber = (value: string, min: number, max: number) =>
  /^\d+$/.test(value.trim()) && Number(value) >= min && Number(value) <= max;

function ChallengeForm({
  target,
  classes,
  onClose,
  onSaved,
}: ChallengeFormDialogProps & { target: ChallengeFormTarget }) {
  const { t, i18n } = useTranslation();
  const [values, setValues] = useState<FormValues>(initialValues);
  const [error, setError] = useState<string | null>(null);
  const isLocked = target.mode === 'edit' && target.challenge.is_locked;
  const { call: save, isLoading } = useCallablePromise((payload: RewardChallengePayload) =>
    target.mode === 'edit'
      ? DansshipAPI.rewardsAdmin.updateChallenge(target.challenge.id, payload)
      : DansshipAPI.rewardsAdmin.createChallenge(payload),
  );

  const set = (change: Partial<FormValues>) => {
    setError(null);
    setValues(current => ({ ...current, ...change }));
  };

  const submit = async () => {
    const problem = findProblem();

    if (problem) {
      setError(t(`rewards:admin.challenges.form.errors.${problem}`));

      return;
    }

    const { ok, error: apiError } = await save({
      name: values.name.trim(),
      description: values.description.trim() || null,
      goal_type: values.goalType,
      goal: Number(values.goal),
      starts_on: values.startsOn,
      ends_on: values.endsOn,
      points: Number(values.points),
      class_ids: values.goalType === 'selected_classes' ? values.classIds : [],
    });

    if (!ok) {
      setError(rewardErrorText(i18n, apiError, 'rewards:admin.actionFailed'));

      return;
    }

    toast.success(t(`rewards:admin.challenges.${target.mode === 'edit' ? 'updated' : 'created'}`));
    onSaved(target.mode);
  };

  return (
    <form
      noValidate
      className='grid gap-4'
      onSubmit={event => {
        event.preventDefault();
        void submit();
      }}
    >
      {isLocked ? (
        <p className='m-0 rounded-xl border border-tertiary-700 bg-tertiary-100 px-4 py-3 text-sm'>
          {t('rewards:admin.challenges.form.locked')}
        </p>
      ) : null}
      <Field
        id='challenge-name'
        label={t('rewards:admin.challenges.form.name')}
        placeholder={t('rewards:admin.challenges.form.namePlaceholder')}
        maxLength={MAX.name}
        value={values.name}
        onChange={name => set({ name })}
      />
      <Field
        id='challenge-description'
        label={t('rewards:admin.challenges.form.description')}
        placeholder={t('rewards:admin.challenges.form.descriptionPlaceholder')}
        maxLength={MAX.description}
        value={values.description}
        onChange={description => set({ description })}
      />
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <div className='grid content-end gap-2'>
          <Label htmlFor='challenge-type'>{t('rewards:admin.challenges.form.type')}</Label>
          <Select
            value={values.goalType}
            disabled={isLocked}
            onValueChange={value => set({ goalType: value as ChallengeGoalType })}
          >
            <SelectTrigger id='challenge-type' className='w-full'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GOAL_TYPES.map(type => (
                <SelectItem key={type} value={type}>
                  {t(`rewards:admin.challenges.form.types.${type}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Field
          id='challenge-goal'
          type='number'
          min={1}
          disabled={isLocked}
          label={t(`rewards:admin.challenges.form.goal.${values.goalType}`)}
          value={values.goal}
          onChange={goal => set({ goal })}
        />
        <Field
          id='challenge-from'
          type='date'
          disabled={isLocked}
          label={t('rewards:admin.challenges.form.startsOn')}
          value={values.startsOn}
          onChange={startsOn => set({ startsOn })}
        />
        <Field
          id='challenge-to'
          type='date'
          min={values.startsOn || undefined}
          disabled={isLocked}
          label={t('rewards:admin.challenges.form.endsOn')}
          value={values.endsOn}
          onChange={endsOn => set({ endsOn })}
        />
        <Field
          id='challenge-points'
          type='number'
          min={0}
          disabled={isLocked}
          label={t('rewards:admin.challenges.form.points')}
          value={values.points}
          onChange={points => set({ points })}
        />
      </div>

      {values.goalType === 'selected_classes' ? (
        <fieldset className='m-0 rounded-xl border border-border px-4 py-3'>
          <legend className='px-1 text-sm font-medium'>{t('rewards:admin.challenges.form.classes')}</legend>
          <div className='grid grid-cols-1 gap-x-4 sm:grid-cols-2'>
            {classes.map(item => (
              <Label key={item.id} className='flex min-h-11 cursor-pointer items-center gap-3 font-normal'>
                <Checkbox
                  checked={values.classIds.includes(item.id)}
                  disabled={isLocked}
                  onCheckedChange={checked =>
                    set({
                      classIds:
                        checked === true ? [...values.classIds, item.id] : values.classIds.filter(id => id !== item.id),
                    })
                  }
                />
                {item.name}
              </Label>
            ))}
          </div>
        </fieldset>
      ) : null}
      {values.goalType === 'consecutive_weeks' ? (
        <p className='m-0 text-sm text-muted-foreground'>{t('rewards:admin.challenges.form.weeksHint')}</p>
      ) : null}
      <p className='m-0 text-sm text-muted-foreground'>{t('rewards:admin.challenges.form.paidHint')}</p>
      {error ? (
        <p role='alert' className='m-0 text-sm font-medium text-alert-500'>
          {error}
        </p>
      ) : null}
      <div className='flex flex-wrap justify-end gap-2'>
        <Button type='button' color='primary' variant='outlined' disabled={isLoading} onClick={onClose}>
          {t('rewards:admin.back')}
        </Button>
        <Button type='submit' color='primary' variant='solid' disabled={isLoading}>
          {isLoading ? t('rewards:admin.processing') : t('rewards:admin.challenges.form.save')}
        </Button>
      </div>
    </form>
  );

  function initialValues(): FormValues {
    if (target.mode === 'create') return EMPTY;

    const { challenge, mode } = target;
    const isDuplicate = mode === 'duplicate';
    const known = new Set(classes.map(item => item.id));

    return {
      name: isDuplicate
        ? t('rewards:admin.challenges.copyName', {
            name: challenge.name,
          }).slice(0, MAX.name)
        : challenge.name,
      description: challenge.description ?? '',
      goalType: challenge.goal_type,
      goal: String(challenge.goal),
      startsOn: isDuplicate ? '' : challenge.starts_on,
      endsOn: isDuplicate ? '' : challenge.ends_on,
      points: String(challenge.points),
      // A class that is no longer active can't be chosen again.
      classIds:
        challenge.is_locked && !isDuplicate ? challenge.class_ids : challenge.class_ids.filter(id => known.has(id)),
    };
  }

  function findProblem(): 'incomplete' | 'order' | 'past' | 'year' | 'classes' | null {
    const { name, goal, points, startsOn, endsOn, goalType, classIds } = values;

    if (!name.trim()) return 'incomplete';

    // The rest can't change any more, and was already accepted.
    if (isLocked) return null;

    if (!isWholeNumber(goal, 1, MAX.goal) || !isWholeNumber(points, 0, MAX.points) || !startsOn || !endsOn) {
      return 'incomplete';
    }

    if (endsOn < startsOn) return 'order';

    if (endsOn < toColombiaDateKey(new Date())) return 'past';

    if (endsOn.slice(0, 4) !== startsOn.slice(0, 4)) return 'year';

    return goalType === 'selected_classes' && !classIds.length ? 'classes' : null;
  }
}

interface FieldProps extends Omit<React.ComponentProps<'input'>, 'onChange'> {
  id: string;
  label: string;
  onChange: (value: string) => void;
}

const Field = ({ id, label, onChange, ...props }: FieldProps) => (
  <div className='grid content-end gap-2'>
    <Label htmlFor={id}>{label}</Label>
    <Input id={id} onChange={event => onChange(event.target.value)} {...props} />
  </div>
);
