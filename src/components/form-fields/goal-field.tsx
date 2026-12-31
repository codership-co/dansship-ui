import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@components/ui';
import { DansshipAPI, type GoalOption, type GoalPayload } from '@core/api';
import { GOALS_OPTIONS } from '@core/constants';
import { cn, OWN_GOAL } from '@helpers';
import { usePromise } from '@hooks';

interface GoalFieldProps {
  label: string;
  value: GoalPayload | null;
  onChange: (goal: GoalPayload) => void;
  error?: string;
  /** The guardian writes the goal of a minor: a list, in third person. */
  forMinor?: boolean;
}

/** The single goal: one of the list, or «Otra» in their own words (ADR-093). */
export function GoalField({ label, value, onChange, error, forMinor = false }: GoalFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const { response } = usePromise(() => DansshipAPI.goals.getOptions());
  const maxLength = response?.data?.custom_text_max_length;
  const text = value?.custom_text ?? '';
  const optionLabel = (option: { value: string; label: string }) =>
    t(forMinor ? `family:goal.options.${option.value}` : option.label);
  const choose = (option: string) => onChange({ option: option as GoalOption, custom_text: text });

  return (
    <div className='grid gap-3'>
      {forMinor ? (
        <div className='grid gap-2'>
          <Label htmlFor={`${id}-option`}>{label}</Label>
          <Select value={value?.option ?? ''} onValueChange={choose}>
            <SelectTrigger id={`${id}-option`}>
              <SelectValue placeholder={t('family:goal.placeholder')} />
            </SelectTrigger>
            <SelectContent>
              {GOALS_OPTIONS.map(option => (
                <SelectItem key={option.value} value={option.value}>
                  {optionLabel(option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <fieldset className='m-0 grid min-w-0 gap-2 border-0 p-0'>
          <legend className='mb-2 p-0 text-sm font-medium'>{label}</legend>
          {GOALS_OPTIONS.map(option => {
            const checked = value?.option === option.value;

            return (
              <label
                key={option.value}
                className={cn(
                  'm-0 flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border bg-white px-3.5 py-2 text-sm font-medium focus-within:outline-2 focus-within:outline-primary',
                  checked ? 'border-primary bg-secondary-200' : 'border-border',
                )}
              >
                <input
                  type='radio'
                  name={`${id}-option`}
                  checked={checked}
                  onChange={() => choose(option.value)}
                  className='size-5 flex-none accent-primary [color-scheme:light]'
                />
                {optionLabel(option)}
              </label>
            );
          })}
        </fieldset>
      )}

      {value?.option === OWN_GOAL ? (
        <div className='grid gap-2'>
          <Label htmlFor={`${id}-text`}>{t(forMinor ? 'family:goal.own' : 'profile:goal.own')}</Label>
          <Input
            id={`${id}-text`}
            value={text}
            maxLength={maxLength}
            placeholder={t(forMinor ? 'family:goal.ownPlaceholder' : 'profile:goal.ownPlaceholder')}
            aria-invalid={Boolean(error)}
            onChange={event => onChange({ option: OWN_GOAL, custom_text: event.target.value })}
          />
          {maxLength ? (
            <small className='m-0 text-right text-muted-foreground'>
              {t('profile:goal.count', { count: text.length, max: maxLength })}
            </small>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role='alert' className='m-0 text-sm text-alert-600'>
          {error}
        </p>
      ) : null}
    </div>
  );
}
