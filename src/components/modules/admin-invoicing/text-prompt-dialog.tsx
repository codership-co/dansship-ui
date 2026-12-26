import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@components/ui';

interface TextPromptDialogProps {
  title: string;
  description: string;
  /** Required text fields, in order. */
  fields: Array<{ name: string; label: string }>;
  confirmLabel: string;
  confirmColor?: 'primary' | 'alert';
  onClose: () => void;
  onConfirm: (values: Record<string, string>) => Promise<void>;
}

/** Asks for required texts before an action (exclude, void). */
export function TextPromptDialog({
  title,
  description,
  fields,
  confirmLabel,
  confirmColor = 'primary',
  onClose,
  onConfirm,
}: TextPromptDialogProps) {
  const { t } = useTranslation();
  const [values, setValues] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const isValid = fields.every(field => values[field.name]?.trim());

  const confirm = async () => {
    setIsSaving(true);

    try {
      await onConfirm(Object.fromEntries(fields.map(field => [field.name, values[field.name].trim()])));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          className='grid gap-4'
          onSubmit={event => {
            event.preventDefault();

            if (isValid && !isSaving) void confirm();
          }}
        >
          {fields.map(field => (
            <div key={field.name} className='grid gap-1.5'>
              <Label htmlFor={`prompt-${field.name}`}>{field.label}</Label>
              <Input
                id={`prompt-${field.name}`}
                value={values[field.name] ?? ''}
                onChange={event => setValues(current => ({ ...current, [field.name]: event.target.value }))}
              />
            </div>
          ))}
          <DialogFooter>
            <Button color='primary' variant='outlined' type='button' onClick={onClose}>
              {t('admin:invoicing.cancel')}
            </Button>
            <Button color={confirmColor} variant='solid' type='submit' disabled={!isValid || isSaving}>
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
