import { format } from 'date-fns';
import { type ReactNode } from 'react';
import { DateBefore } from 'react-day-picker';
import { type Control, Controller, type FieldValues, type Path } from 'react-hook-form';
import { LuCircleAlert } from 'react-icons/lu';

import { Calendar, Input, Label, Popover, PopoverContent, PopoverTrigger } from '@components/ui';
import { cn } from '@helpers';
import { useDateLocale } from '@hooks';

interface DateFieldProps<T extends FieldValues = Record<string, unknown>> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  id?: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  icon?: ReactNode;
  rightElement?: ReactNode;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  pattern?: string;
  maxLength?: number;
  disabled?: boolean;
  min?: Date;
  max?: Date;
  helperText?: string;
  /** Shown next to the label, e.g. an info tip. */
  labelAddon?: ReactNode;
}

export function DateField<T extends FieldValues = Record<string, unknown>>({
  control,
  name,
  label,
  id,
  type = 'text',
  placeholder,
  autoComplete,
  icon,
  rightElement,
  inputMode,
  pattern,
  maxLength,
  disabled,
  min,
  max,
  helperText,
  labelAddon,
}: DateFieldProps<T>) {
  const locale = useDateLocale();
  const hasLeftIcon = Boolean(icon);
  const hasRightElement = Boolean(rightElement);
  const fieldId = id || `field-${name}`;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <div className='grid gap-2'>
          {labelAddon ? (
            <div className='flex items-center gap-1.5'>
              <Label htmlFor={fieldId}>{label}</Label>
              {labelAddon}
            </div>
          ) : (
            <Label htmlFor={fieldId}>{label}</Label>
          )}
          <div className='relative'>
            {hasLeftIcon && <div className='absolute top-0 left-0 h-full pl-3 flex items-center'>{icon}</div>}
            <Popover>
              <PopoverTrigger className='w-full'>
                <Input
                  id={fieldId}
                  type={type}
                  placeholder={placeholder}
                  autoComplete={autoComplete}
                  inputMode={inputMode}
                  pattern={pattern}
                  maxLength={maxLength}
                  disabled={disabled}
                  className={cn(
                    'pr-8 pointer-events-none',
                    hasLeftIcon && 'pl-10',
                    hasRightElement && !error && 'pr-10',
                    hasRightElement && error && 'pr-16',
                    error && 'outline-alert-600 focus-visible:ring-alert-600',
                  )}
                  value={field.value ? format(field.value, 'PP', { locale }) : placeholder}
                  onChange={() => {}}
                />
              </PopoverTrigger>
              <PopoverContent className='w-auto p-0' align='start'>
                <Calendar
                  mode='single'
                  captionLayout='dropdown'
                  selected={field.value}
                  onSelect={field.onChange}
                  disabled={{ before: min, after: max } as DateBefore}
                  autoFocus
                />
              </PopoverContent>
            </Popover>
            {(hasRightElement || error) && (
              <div className='absolute top-0 right-0 h-full z-10 pr-3 flex items-center gap-2'>
                {error && <LuCircleAlert className='h-4 w-4 text-alert-600' />}
                {rightElement}
              </div>
            )}
          </div>
          {error && (
            <label htmlFor={fieldId} className='m-0 text-small text-alert-600'>
              {error.message}
            </label>
          )}
          {helperText && (
            <label htmlFor={fieldId} className='m-0 text-small'>
              {helperText}
            </label>
          )}
        </div>
      )}
    />
  );
}
