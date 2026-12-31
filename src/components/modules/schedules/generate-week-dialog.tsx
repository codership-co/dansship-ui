import { format, parseISO } from 'date-fns';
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
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@components/ui';
import { type GenerateWeekPayload, scheduleErrorKey } from '@core/api';
import { useDateLocale, useScheduleTemplates } from '@hooks';

interface GenerateWeekDialogProps {
  onClose: () => void;
  /** The Monday (yyyy-MM-dd). */
  weekStart: string;
  /** Classes of the draft on screen; null when the week has none yet. */
  draftClassCount: number | null;
  onGenerate: (payload: GenerateWeekPayload) => Promise<{ ok: boolean; error: unknown }>;
}

/** Builds the draft of a future week from a template, replacing the current one if the admin confirms (ADR-092). */
export function GenerateWeekDialog({ onClose, weekStart, draftClassCount, onGenerate }: GenerateWeekDialogProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const { templates, hasFailed } = useScheduleTemplates();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const templateId = chosenId ?? templates?.find(item => item.is_active)?.id ?? templates?.[0]?.id ?? '';
  const isReplacing = draftClassCount !== null;

  const handleGenerate = async () => {
    setError(null);
    setIsGenerating(true);

    try {
      const result = await onGenerate({
        week_start_date: weekStart,
        template_id: templateId,
        replace_draft: isReplacing,
      });

      if (result.ok) {
        onClose();
      } else {
        setError(t(scheduleErrorKey(result.error, 'schedules:generate.failed')));
      }
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => !open && !isGenerating && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader className='pr-8 text-left'>
          <DialogTitle>{t('schedules:generate.button')}</DialogTitle>
          <DialogDescription>
            {t('schedules:generate.description', { week: format(parseISO(weekStart), 'd MMM yyyy', { locale }) })}
          </DialogDescription>
        </DialogHeader>
        {hasFailed ? (
          <p role='alert' className='m-0 text-sm text-destructive'>
            {t('schedules:generate.loadFailed')}
          </p>
        ) : null}
        {templates?.length === 0 ? (
          <p className='m-0 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900'>
            {t('schedules:generate.noTemplates')}
          </p>
        ) : null}
        {templates?.length ? (
          <div className='grid gap-2'>
            <Label htmlFor='generate-template'>{t('schedules:generate.template')}</Label>
            <Select value={templateId} onValueChange={setChosenId} disabled={isGenerating}>
              <SelectTrigger id='generate-template' className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {templates.map(item => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.is_active ? t('schedules:generate.activeOption', { name: item.name }) : item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        {isReplacing && templates?.length ? (
          <p
            role='alert'
            className='m-0 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900'
          >
            {t('schedules:generate.replaceWarning', {
              classes: t('schedules:classCount', { count: draftClassCount }),
            })}
          </p>
        ) : null}
        {error ? (
          <p role='alert' className='m-0 text-sm text-destructive'>
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button color='primary' variant='outlined' type='button' disabled={isGenerating} onClick={onClose}>
            {t('common:cancel')}
          </Button>
          {templates?.length === 0 ? null : (
            <Button
              color={isReplacing ? 'alert' : 'primary'}
              variant='solid'
              type='button'
              disabled={isGenerating || !templateId}
              onClick={() => void handleGenerate()}
            >
              {t(
                isGenerating
                  ? 'schedules:generate.generating'
                  : isReplacing
                    ? 'schedules:generate.replace'
                    : 'schedules:generate.confirm',
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
