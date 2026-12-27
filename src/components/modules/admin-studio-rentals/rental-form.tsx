import { Button } from 'polpo/components';
import { type ReactNode, useId } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@components/ui';
import { formatWallTime } from '@helpers';

/** The largest amount the API stores. */
export const MAX_PRICE_DIGITS = 8;

interface RentalDialogProps {
  title: string;
  description?: string;
  error?: string | null;
  isSaving?: boolean;
  /** Replaces the usual cancel and save buttons. */
  footer?: ReactNode;
  saveLabel?: string;
  cancelLabel?: string;
  saveColor?: 'primary' | 'alert';
  canSave?: boolean;
  onSave?: () => void;
  onClose: () => void;
  children?: ReactNode;
}

/** The form dialogs of the screen: title, fields, error and buttons. It never closes while saving. */
export function RentalDialog({
  title,
  description,
  error,
  isSaving = false,
  footer,
  saveLabel,
  cancelLabel,
  saveColor = 'primary',
  canSave = true,
  onSave,
  onClose,
  children,
}: RentalDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open onOpenChange={open => !open && !isSaving && onClose()}>
      <DialogContent
        className='max-h-[92dvh] overflow-y-auto sm:max-w-lg'
        {...(description ? {} : { 'aria-describedby': undefined })}
      >
        <DialogHeader className='pr-10 text-left'>
          <DialogTitle className='leading-snug'>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <form
          className='grid grid-cols-[minmax(0,1fr)] gap-4'
          noValidate
          onSubmit={event => {
            event.preventDefault();

            if (canSave && !isSaving) onSave?.();
          }}
        >
          {children}
          {error ? (
            <p role='alert' className='m-0 text-sm font-semibold text-alert-800'>
              {error}
            </p>
          ) : null}
          {footer ?? (
            <DialogFooter>
              <Button
                type='button'
                color='primary'
                variant='outlined'
                className='min-h-11'
                disabled={isSaving}
                onClick={onClose}
              >
                {cancelLabel ?? t('common:cancel')}
              </Button>
              <Button
                type='submit'
                color={saveColor}
                variant='solid'
                className='min-h-11'
                disabled={!canSave}
                isLoading={isSaving}
              >
                {saveLabel ?? t('common:save')}
              </Button>
            </DialogFooter>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface FieldProps {
  label: string;
  hint?: string;
  children: (id: string) => ReactNode;
}

export function Field({ label, hint, children }: FieldProps) {
  const id = useId();

  return (
    <div className='grid min-w-0 content-between gap-2'>
      <Label htmlFor={id}>{label}</Label>
      {children(id)}
      {hint ? <p className='m-0 text-xs text-muted-foreground'>{hint}</p> : null}
    </div>
  );
}

interface OptionSelectProps {
  id?: string;
  label?: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
  onChange: (value: string) => void;
}

export function OptionSelect({ id, label, value, options, placeholder, onChange }: OptionSelectProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} aria-label={label}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map(option => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const FIRST_HOUR = 6;
const LAST_HOUR = 22;

interface HourSelectProps {
  id?: string;
  label?: string;
  value: number;
  onChange: (hour: number) => void;
}

/** Whole hours of the day; one saved out of the usual range stays in the list. */
export function HourSelect({ id, label, value, onChange }: HourSelectProps) {
  const hours = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, index) => FIRST_HOUR + index);
  const shown = hours.includes(value) ? hours : [...hours, value].sort((left, right) => left - right);

  return (
    <OptionSelect
      id={id}
      label={label}
      value={String(value)}
      options={shown.map(hour => ({ value: String(hour), label: hourLabel(hour) }))}
      onChange={next => onChange(Number(next))}
    />
  );
}

export function hourLabel(hour: number): string {
  const minutes = Math.round((hour % 1) * 60);

  return formatWallTime(`${Math.floor(hour) % 24}:${minutes}`);
}

interface SwitchRowProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function SwitchRow({ label, checked, onChange }: SwitchRowProps) {
  const id = useId();

  return (
    <div className='flex min-h-11 items-center justify-between gap-4'>
      <Label htmlFor={id} className='leading-snug'>
        {label}
      </Label>
      <Switch id={id} checked={checked} className='data-[state=unchecked]:bg-gray-500' onCheckedChange={onChange} />
    </div>
  );
}
