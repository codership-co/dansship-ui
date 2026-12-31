import { Button } from 'polpo/components';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { TIME_OPTIONS } from './schedule-days';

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
import { DansshipAPI, type ScheduleHolidayRule } from '@core/api';
import { formatWallTime } from '@helpers';
import { usePromise, useScheduleAction } from '@hooks';

/** The two hours that move the evening classes to the morning of a holiday (RN-12). */
export function HolidayRule() {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const { response, reFetch } = usePromise(() => DansshipAPI.scheduleTemplatesAdmin.getHolidayRule());
  const rule = response?.data;

  if (!rule) {
    return null;
  }

  return (
    <div className='flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3'>
      <div className='min-w-0 flex-[1_1_18rem] text-sm'>
        <p className='m-0 font-semibold'>{t('schedules:holidayRule.summaryTitle')}</p>
        <p className='m-0 text-muted-foreground'>
          {t('schedules:holidayRule.summary', {
            cutoff: formatWallTime(rule.cutoff_time),
            first: formatWallTime(rule.first_start_time),
          })}
        </p>
      </div>
      <Button color='primary' variant='text' size='small' type='button' onClick={() => setIsEditing(true)}>
        {t('schedules:holidayRule.change')}
      </Button>
      {isEditing ? (
        <HolidayRuleDialog
          rule={rule}
          onClose={() => setIsEditing(false)}
          onSaved={() => {
            setIsEditing(false);
            void reFetch();
          }}
        />
      ) : null}
    </div>
  );
}

interface HolidayRuleDialogProps {
  rule: ScheduleHolidayRule;
  onClose: () => void;
  onSaved: () => void;
}

function HolidayRuleDialog({ rule, onClose, onSaved }: HolidayRuleDialogProps) {
  const { t } = useTranslation();
  const { run, isRunning } = useScheduleAction();
  const [cutoff, setCutoff] = useState(rule.cutoff_time.slice(0, 5));
  const [first, setFirst] = useState(rule.first_start_time.slice(0, 5));
  const isInvalid = first >= cutoff;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const { ok } = await run(
      () => DansshipAPI.scheduleTemplatesAdmin.saveHolidayRule({ cutoff_time: cutoff, first_start_time: first }),
      { success: 'schedules:holidayRule.saved', failed: 'schedules:templates.failed' },
    );

    if (ok) {
      onSaved();
    }
  };

  const field = (id: string, label: string, value: string, onChange: (time: string) => void) => (
    <div className='grid min-w-0 content-start gap-2'>
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className='w-full'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TIME_OPTIONS.map(time => (
            <SelectItem key={time} value={time}>
              {time}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <Dialog open onOpenChange={open => !open && !isRunning && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader className='pr-8 text-left'>
          <DialogTitle>{t('schedules:holidayRule.title')}</DialogTitle>
          <DialogDescription>{t('schedules:holidayRule.help')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={event => void handleSubmit(event)} className='grid gap-4'>
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
            {field('holiday-cutoff', t('schedules:holidayRule.cutoff'), cutoff, setCutoff)}
            {field('holiday-first', t('schedules:holidayRule.first'), first, setFirst)}
          </div>
          {isInvalid ? (
            <p role='alert' className='m-0 text-sm text-destructive'>
              {t('errors:codes.SCHEDULE_HOLIDAY_RULE_INVALID')}
            </p>
          ) : null}
          <p className='m-0 text-xs text-muted-foreground'>{t('schedules:holidayRule.note')}</p>
          <DialogFooter>
            <Button color='primary' variant='outlined' type='button' disabled={isRunning} onClick={onClose}>
              {t('common:cancel')}
            </Button>
            <Button color='primary' variant='solid' type='submit' disabled={isRunning || isInvalid}>
              {t(isRunning ? 'common:saving' : 'common:save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
