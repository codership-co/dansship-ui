import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { levelText, MedalImage, rewardErrorText } from '../rewards';

import { Field, isWholeNumber } from './form-field';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@components/ui';
import {
  DansshipAPI,
  type AchievementOptions,
  type AchievementPayload,
  type AchievementPeriod,
  type AdminAchievement,
  type AdminMedalType,
  type MedalAudience,
  type MedalLevel,
  type RewardMedalMetric,
} from '@core/api';
import { useCallablePromise } from '@hooks';

export type AchievementFormTarget = { mode: 'create' } | { mode: 'edit' | 'duplicate'; achievement: AdminAchievement };

interface AchievementFormDialogProps {
  /** Null keeps it closed. */
  target: AchievementFormTarget | null;
  types: Array<AdminMedalType>;
  options: AchievementOptions;
  /** Days after the plan ends in which a free class still counts. */
  graceDays: number;
  onClose: () => void;
  onSaved: (mode: AchievementFormTarget['mode']) => void;
}

/** Create, edit or duplicate an achievement. */
export function AchievementFormDialog({ target, onClose, ...props }: AchievementFormDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={target !== null} onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent aria-describedby={undefined} className='max-h-[95dvh] overflow-y-auto sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{t(`rewards:admin.achievements.form.${target?.mode ?? 'create'}Title`)}</DialogTitle>
        </DialogHeader>
        {target ? <AchievementForm target={target} onClose={onClose} {...props} /> : null}
      </DialogContent>
    </Dialog>
  );
}

const AUDIENCES: Array<MedalAudience> = ['student', 'instructor'];
const FOUNDER_METRICS: Array<RewardMedalMetric> = ['founder_year', 'team_founder_year'];
const CLASS_RULE_METRICS: Array<RewardMedalMetric> = ['classes_attended', 'weeks_with_class'];

/** Same limits as the API (`AchievementWrite`). */
const MAX = { name: 80, message: 200, goal: 10_000, points: 100_000 };

interface LevelValues {
  goal: string;
  points: string;
  message: string;
}

const EMPTY_LEVEL: LevelValues = { goal: '', points: '', message: '' };

interface FormValues {
  name: string;
  audience: MedalAudience;
  metric: RewardMedalMetric;
  period: AchievementPeriod;
  typeId: string;
  countsFrom: string;
  limitDate: string;
  eventId: string;
  participantTypeId: string;
  levels: Partial<Record<MedalLevel, LevelValues>>;
}

type Problem =
  'name' | 'medalType' | 'countsFrom' | 'limitDate' | 'participantType' | 'goals' | 'order' | 'points' | 'messages';

function AchievementForm({
  target,
  types,
  options,
  graceDays,
  onClose,
  onSaved,
}: AchievementFormDialogProps & { target: AchievementFormTarget }) {
  const { t, i18n } = useTranslation();
  const [values, setValues] = useState<FormValues>(initialValues);
  const [error, setError] = useState<string | null>(null);
  const isLocked = target.mode === 'edit' && target.achievement.is_locked;
  const { call: save, isLoading } = useCallablePromise((payload: AchievementPayload) =>
    DansshipAPI.rewardsAdmin.saveAchievement(payload, target.mode === 'edit' ? target.achievement.id : undefined),
  );

  const { metric, audience, period } = values;
  const periods = periodsOf(metric);
  const isOnce = isOnceOnly(metric);
  const metrics = options.metrics.filter(item => item.audience === audience);
  const availableTypes = typesFor(metric);
  const type = availableTypes.find(item => item.id === values.typeId);
  const levels = type?.levels ?? [];
  const isEvent = metric === 'event_participation';
  const events = eventOptions();
  const participantTypes = events.find(item => item.id === values.eventId)?.participant_types ?? [];
  const pointsTotal = levels.reduce((total, { level }) => total + (Number(levelValues(level).points) || 0), 0);

  const set = (change: Partial<FormValues>) => {
    setError(null);
    setValues(current => ({ ...current, ...change }));
  };

  const setLevel = (level: MedalLevel, change: Partial<LevelValues>) => {
    setError(null);
    setValues(current => ({
      ...current,
      levels: { ...current.levels, [level]: { ...(current.levels[level] ?? EMPTY_LEVEL), ...change } },
    }));
  };

  const submit = async () => {
    const problem = findProblem();

    if (problem) {
      setError(t(`rewards:admin.achievements.form.errors.${problem}`));

      return;
    }

    const { ok, error: apiError } = await save({
      name: values.name.trim(),
      audience,
      metric,
      period,
      medal_type_id: values.typeId,
      counts_from: period === 'since_date' ? values.countsFrom : null,
      limit_date: FOUNDER_METRICS.includes(metric) ? values.limitDate : null,
      participant_type_id: isEvent ? values.participantTypeId : null,
      levels: levels.map(({ level }) => {
        const { goal, points, message } = levelValues(level);

        return { level, goal: isOnce ? 1 : Number(goal), points: Number(points), message: message.trim() };
      }),
    });

    if (!ok) {
      setError(rewardErrorText(i18n, apiError, 'rewards:admin.actionFailed'));

      return;
    }

    toast.success(t(`rewards:admin.achievements.${target.mode === 'edit' ? 'updated' : 'created'}`));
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
          {t('rewards:admin.achievements.form.locked')}
        </p>
      ) : null}
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <Field
          id='achievement-name'
          label={t('rewards:admin.achievements.form.name')}
          placeholder={t('rewards:admin.achievements.form.namePlaceholder')}
          maxLength={MAX.name}
          value={values.name}
          onChange={name => set({ name })}
        />
        <Choice
          id='achievement-audience'
          label={t('rewards:admin.achievements.form.audience')}
          value={audience}
          disabled={isLocked}
          options={AUDIENCES.map(id => ({ id, name: t(`rewards:admin.achievements.audience.${id}`) }))}
          onChange={id => {
            const first = options.metrics.find(item => item.audience === id);

            if (first) set({ audience: id as MedalAudience, ...withMetric(first.metric) });
          }}
        />
        <Choice
          id='achievement-metric'
          label={t('rewards:admin.achievements.form.metric')}
          value={metric}
          disabled={isLocked}
          options={metrics.map(item => ({
            id: item.metric,
            name: t(`rewards:admin.achievements.metrics.${item.metric}`),
          }))}
          onChange={id => set(withMetric(id as RewardMedalMetric))}
        />
        <Choice
          id='achievement-type'
          label={t('rewards:admin.achievements.form.medalType')}
          value={values.typeId}
          disabled={isLocked}
          options={availableTypes}
          onChange={typeId => set({ typeId })}
        />
        <Choice
          id='achievement-period'
          label={t('rewards:admin.achievements.form.period')}
          value={period}
          disabled={isLocked || periods.length === 1}
          options={periods.map(id => ({ id, name: t(`rewards:admin.achievements.periods.${id}`) }))}
          onChange={id => set({ period: id as AchievementPeriod })}
        />
        {period === 'since_date' ? (
          <Field
            id='achievement-from'
            type='date'
            disabled={isLocked}
            label={t('rewards:admin.achievements.form.countsFrom')}
            value={values.countsFrom}
            onChange={countsFrom => set({ countsFrom })}
          />
        ) : null}
        {FOUNDER_METRICS.includes(metric) ? (
          <Field
            id='achievement-limit'
            type='date'
            disabled={isLocked}
            label={t('rewards:admin.achievements.form.limitDate')}
            value={values.limitDate}
            onChange={limitDate => set({ limitDate })}
          />
        ) : null}
        {isEvent ? (
          <>
            <Choice
              id='achievement-event'
              label={t('rewards:admin.achievements.form.event')}
              value={values.eventId}
              disabled={isLocked}
              options={events}
              onChange={eventId => set({ eventId, participantTypeId: '' })}
            />
            <Choice
              id='achievement-participant'
              label={t('rewards:admin.achievements.form.participantType')}
              value={values.participantTypeId}
              disabled={isLocked || !participantTypes.length}
              options={participantTypes}
              onChange={participantTypeId => set({ participantTypeId })}
            />
          </>
        ) : null}
      </div>
      <Hint>
        {period === 'once'
          ? t('rewards:admin.achievements.form.onlyOneLevel')
          : t(`rewards:admin.achievements.form.periodHint.${period}`)}
      </Hint>

      {levels.length ? (
        <h3 className='m-0 text-lg font-semibold'>
          {t(`rewards:admin.achievements.form.${levels.length > 1 ? 'eachLevel' : 'theMedal'}`)}
        </h3>
      ) : !availableTypes.length ? (
        <p className='m-0 text-sm font-medium'>{t('rewards:admin.achievements.form.noSingleType')}</p>
      ) : null}
      {type
        ? type.levels.map(medal => {
            const { level } = medal;
            const { goal, points, message } = levelValues(level);

            return (
              <fieldset key={level} className='m-0 min-w-0 rounded-xl border border-border p-3.5'>
                <legend className='sr-only'>{levelText(t, level)}</legend>
                <div className='grid grid-cols-[auto_repeat(2,minmax(0,1fr))] items-end gap-3'>
                  <div aria-hidden='true' className='grid min-w-14 justify-items-center gap-1'>
                    <MedalImage medal={{ ...medal, shape: type.shape }} className='size-12' />
                    <span className='text-sm font-semibold'>{levelText(t, level)}</span>
                  </div>
                  {isOnce ? null : (
                    <Field
                      id={`achievement-goal-${level}`}
                      type='number'
                      min={1}
                      label={t(`rewards:admin.achievements.form.unit.${metric}`)}
                      value={goal}
                      onChange={value => setLevel(level, { goal: value })}
                    />
                  )}
                  <Field
                    id={`achievement-points-${level}`}
                    type='number'
                    min={0}
                    label={t('rewards:admin.achievements.form.points')}
                    value={points}
                    onChange={value => setLevel(level, { points: value })}
                  />
                  <div className='col-span-full'>
                    <Field
                      id={`achievement-message-${level}`}
                      maxLength={MAX.message}
                      label={t('rewards:admin.achievements.form.message')}
                      placeholder={t('rewards:admin.achievements.form.messagePlaceholder')}
                      value={message}
                      onChange={value => setLevel(level, { message: value })}
                    />
                  </div>
                </div>
              </fieldset>
            );
          })
        : null}
      {levels.length > 1 ? <Hint>{t('rewards:admin.achievements.form.total', { total: pointsTotal })}</Hint> : null}
      {CLASS_RULE_METRICS.includes(metric) ? (
        <Hint>{t('rewards:admin.achievements.form.classRule', { count: graceDays })}</Hint>
      ) : null}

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
          {isLoading ? t('rewards:admin.processing') : t('rewards:admin.achievements.form.save')}
        </Button>
      </div>
    </form>
  );

  function periodsOf(id: RewardMedalMetric): Array<AchievementPeriod> {
    return options.metrics.find(item => item.metric === id)?.periods ?? [];
  }

  function isOnceOnly(id: RewardMedalMetric): boolean {
    return periodsOf(id)[0] === 'once';
  }

  /** Something that happens once has no levels to climb. */
  function typesFor(id: RewardMedalMetric): Array<AdminMedalType> {
    return types.filter(item => !isOnceOnly(id) || !item.has_podium);
  }

  /** A metric with the period and the type already chosen, when they are valid for it. */
  function withMetric(id: RewardMedalMetric, current: Partial<FormValues> = values) {
    const allowed = periodsOf(id);
    const allowedTypes = typesFor(id);

    return {
      metric: id,
      period: allowed.find(item => item === current.period) ?? allowed[0],
      typeId: (allowedTypes.find(item => item.id === current.typeId) ?? allowedTypes.at(0))?.id ?? '',
    };
  }

  function levelValues(level: MedalLevel): LevelValues {
    return values.levels[level] ?? EMPTY_LEVEL;
  }

  /** The published events and, when editing, the one already chosen. */
  function eventOptions() {
    if (target.mode !== 'edit') return options.events;

    const {
      event_id: id,
      event_name: name,
      participant_type_id: typeId,
      participant_type_name: typeName,
    } = target.achievement;
    const isListed = options.events.some(item => item.participant_types.some(kind => kind.id === typeId));

    if (!id || !typeId || isListed) return options.events;

    const own = { id, name: name ?? '', participant_types: [{ id: typeId, name: typeName ?? '' }] };

    return [own, ...options.events.filter(item => item.id !== id)];
  }

  function initialValues(): FormValues {
    const empty = {
      name: '',
      countsFrom: '',
      limitDate: '',
      eventId: '',
      participantTypeId: '',
      levels: {},
    };

    if (target.mode === 'create') {
      const [first] = options.metrics.filter(item => item.audience === 'student');

      return { ...empty, audience: 'student', ...withMetric(first.metric, {}) };
    }

    const { achievement, mode } = target;
    const isListed = options.events.some(item =>
      item.participant_types.some(kind => kind.id === achievement.participant_type_id),
    );
    // A copy can't count an event that is no longer offered.
    const hasEvent = mode === 'edit' || isListed;

    return {
      name:
        mode === 'duplicate'
          ? t('rewards:admin.achievements.copyName', { name: achievement.name }).slice(0, MAX.name)
          : achievement.name,
      audience: achievement.audience,
      metric: achievement.metric,
      period: achievement.period,
      typeId: achievement.medal_type.id,
      countsFrom: achievement.counts_from ?? '',
      limitDate: achievement.limit_date ?? '',
      eventId: (hasEvent && achievement.event_id) || '',
      participantTypeId: (hasEvent && achievement.participant_type_id) || '',
      levels: Object.fromEntries(
        achievement.levels.map(({ level, goal, points, message }) => [
          level,
          { goal: String(goal), points: String(points), message: message ?? '' },
        ]),
      ),
    };
  }

  function findProblem(): Problem | null {
    const rows = levels.map(({ level }) => levelValues(level));
    const goals = rows.map(({ goal }) => Number(goal));

    if (!values.name.trim()) return 'name';

    if (!rows.length) return 'medalType';

    if (period === 'since_date' && !values.countsFrom) return 'countsFrom';

    if (FOUNDER_METRICS.includes(metric) && !values.limitDate) return 'limitDate';

    if (isEvent && !values.participantTypeId) return 'participantType';

    if (!isOnce && !rows.every(({ goal }) => isWholeNumber(goal, 1, MAX.goal))) return 'goals';

    if (!isOnce && goals.some((goal, index) => index > 0 && goal <= goals[index - 1])) return 'order';

    if (!rows.every(({ points }) => isWholeNumber(points, 0, MAX.points))) return 'points';

    return rows.every(({ message }) => message.trim()) ? null : 'messages';
  }
}

const Hint = ({ children }: { children: React.ReactNode }) => (
  <p className='m-0 text-sm text-muted-foreground'>{children}</p>
);

interface ChoiceProps {
  id: string;
  label: string;
  value: string;
  options: Array<{ id: string; name: string }>;
  disabled?: boolean;
  onChange: (id: string) => void;
}

function Choice({ id, label, value, options, disabled, onChange }: ChoiceProps) {
  const { t } = useTranslation();

  return (
    <div className='grid min-w-0 content-end gap-2'>
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} disabled={disabled} onValueChange={onChange}>
        <SelectTrigger id={id} className='w-full min-w-0'>
          <SelectValue placeholder={t('rewards:admin.achievements.form.choose')} />
        </SelectTrigger>
        <SelectContent>
          {options.map(option => (
            <SelectItem key={option.id} value={option.id}>
              {option.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
