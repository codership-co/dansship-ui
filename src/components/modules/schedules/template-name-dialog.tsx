import { Button } from 'polpo/components';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, Input, Label } from '@components/ui';
import { DansshipAPI, scheduleErrorKey, type ScheduleTemplate } from '@core/api';
import { useScheduleAction } from '@hooks';

const NAME_MAX_LENGTH = 100;

interface TemplateNameDialogProps {
  /** The template to rename; without it, a new one is created. */
  template?: Pick<ScheduleTemplate, 'id' | 'name'>;
  onClose: () => void;
  onSaved: (template: ScheduleTemplate) => void;
}

export function TemplateNameDialog({ template, onClose, onSaved }: TemplateNameDialogProps) {
  const { t } = useTranslation();
  const { run, isRunning } = useScheduleAction();
  const [name, setName] = useState(template?.name ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();

    if (!trimmed) {
      setError(t('schedules:templates.nameRequired'));

      return;
    }

    const result = await run<ScheduleTemplate>(
      () =>
        template
          ? DansshipAPI.scheduleTemplatesAdmin.rename(template.id, trimmed)
          : DansshipAPI.scheduleTemplatesAdmin.create(trimmed),
      {
        success: template ? 'schedules:templates.renamed' : 'schedules:templates.created',
        failed: 'schedules:templates.failed',
      },
    );

    if (result.ok && result.data) {
      onSaved(result.data);
    } else {
      setError(t(scheduleErrorKey(result.error, 'schedules:templates.failed')));
    }
  };

  return (
    <Dialog open onOpenChange={open => !open && !isRunning && onClose()}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader className='pr-8 text-left'>
          <DialogTitle>{t(template ? 'schedules:templates.rename' : 'schedules:templates.new')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={event => void handleSubmit(event)} className='grid gap-4'>
          <div className='grid gap-2'>
            <Label htmlFor='template-name'>{t('schedules:templates.name')}</Label>
            <Input
              id='template-name'
              value={name}
              maxLength={NAME_MAX_LENGTH}
              placeholder={t('schedules:templates.namePlaceholder')}
              onChange={event => {
                setName(event.target.value);
                setError(null);
              }}
            />
            {error ? (
              <p role='alert' className='m-0 text-sm text-destructive'>
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button color='primary' variant='outlined' type='button' disabled={isRunning} onClick={onClose}>
              {t('common:cancel')}
            </Button>
            <Button color='primary' variant='solid' type='submit' disabled={isRunning}>
              {t(isRunning ? 'common:saving' : template ? 'common:save' : 'schedules:templates.create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
