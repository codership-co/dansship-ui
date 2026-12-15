import { zodResolver } from '@hookform/resolvers/zod';
import { TFunction } from 'i18next';
import { Button } from 'polpo/components';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { formatSendHour } from './gift-dates';

import { DateField } from '@components/form-fields';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@components/ui/dialog';
import { colombiaToday, formatCalendarDay, parseCalendarDay, toCalendarDay } from '@helpers';

const createSendDateSchema = (t: TFunction, min: Date, max: Date) =>
  z.object({
    send_date: z
      .date({ error: t('validation:required') })
      .refine(value => value >= min && value <= max, { message: t('gifts:sendDate.pickInRange') }),
  });

type SendDateValues = { send_date: Date };

interface GiftSendDateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recipientName: string;
  /** Current send date (`YYYY-MM-DD`), or null when it goes out at approval. */
  currentDate: string | null;
  maxDate: string;
  sendHour: number;
  isSaving?: boolean;
  onSave: (sendDate: string) => Promise<void>;
}

/** «Cambiar fecha de envío»: one date, today to the latest day the purchase allows. */
export function GiftSendDateDialog({
  open,
  onOpenChange,
  recipientName,
  currentDate,
  maxDate,
  sendHour,
  isSaving = false,
  onSave,
}: GiftSendDateDialogProps) {
  const { t, i18n } = useTranslation();
  const min = colombiaToday();
  const max = parseCalendarDay(maxDate) ?? min;
  const current = parseCalendarDay(currentDate);
  const initial = current && current >= min ? current : min;

  const { control, handleSubmit, reset } = useForm<SendDateValues>({
    resolver: zodResolver(createSendDateSchema(t, min, max)),
    defaultValues: { send_date: initial },
  });

  useEffect(() => {
    if (open) reset({ send_date: initial });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the dialog opens
  }, [open]);

  const hour = formatSendHour(sendHour, i18n.language);

  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!isSaving) onOpenChange(next);
      }}
    >
      <DialogContent className='sm:max-w-120'>
        <form onSubmit={handleSubmit(values => onSave(toCalendarDay(values.send_date)))} className='grid gap-4'>
          <DialogHeader>
            <DialogTitle>{t('gifts:sendDate.dialogTitle')}</DialogTitle>
            <DialogDescription>{t('gifts:sendDate.dialogBody', { name: recipientName, hour })}</DialogDescription>
          </DialogHeader>
          <DateField
            control={control}
            name='send_date'
            label={t('gifts:sendDate.label')}
            min={min}
            max={max}
            helperText={t('gifts:sendDate.dialogHelp', { date: formatCalendarDay(maxDate, i18n.language) })}
          />
          <DialogFooter>
            <Button
              type='button'
              color='primary'
              variant='outlined'
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
            >
              {t('gifts:cancel')}
            </Button>
            <Button type='submit' color='primary' variant='solid' disabled={isSaving}>
              {t('gifts:sendDate.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
