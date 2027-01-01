import { addDays, addMonths } from 'date-fns';
import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { ChoiceCard } from '../admin-eventos/choice-card';
import { rewardErrorText as apiErrorText } from '../rewards';

import { peopleBelow, requestableVersions, weekdayAndDay } from './app-update.helpers';

import {
  Checkbox,
  DatePicker,
  Dialog,
  DialogContent,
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
import { DansshipAPI, type AppPlatform, type AppUpdateRequestPayload, type AppVersionPolicy } from '@core/api';
import { cn, colombiaToday, parseCalendarDay, toCalendarDay } from '@helpers';
import { useCallablePromise } from '@hooks';

const DEFAULT_NOTICE_DAYS = 7;

interface RequestUpdateDialogProps {
  platform: AppPlatform;
  policy: AppVersionPolicy;
  onClose: () => void;
  onSaved: () => void;
}

/** «Pedir actualización»: with a deadline, or blocking the older versions now. Mount it to open it. */
export function RequestUpdateDialog({ platform, policy, onClose, onSaved }: RequestUpdateDialogProps) {
  const { t, i18n } = useTranslation();
  const today = colombiaToday();
  const versions = requestableVersions(policy);
  const [version, setVersion] = useState(versions[0]?.version ?? '');
  const [mode, setMode] = useState<'notice' | 'block'>('notice');
  const [deadline, setDeadline] = useState(() => toCalendarDay(addDays(today, DEFAULT_NOTICE_DAYS)));
  const [isInStore, setIsInStore] = useState(false);
  const { call: request, isLoading } = useCallablePromise((payload: AppUpdateRequestPayload) =>
    DansshipAPI.appVersionsAdmin.requestUpdate(platform, payload),
  );
  const isNotice = mode === 'notice';
  const people = peopleBelow(policy, version);
  const impact =
    people === 0
      ? t('admin:app.dialog.impactNone', { days: policy.active_window_days })
      : isNotice
        ? t('admin:app.dialog.impactNotice', { count: people, date: weekdayAndDay(deadline) })
        : t('admin:app.dialog.impactBlock', { count: people });

  const save = async () => {
    const { ok, error } = await request({ version, deadline: isNotice ? deadline : null, available_in_store: true });

    if (!ok) {
      toast.error(apiErrorText(i18n, error, 'admin:app.saveError'));

      return;
    }

    toast.success(t(isNotice ? 'admin:app.dialog.noticeSaved' : 'admin:app.dialog.blockSaved'));
    onSaved();
  };

  return (
    <Dialog open onOpenChange={next => (next || isLoading ? undefined : onClose())}>
      <DialogContent aria-describedby={undefined} className='max-h-[95dvh] overflow-y-auto sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>{t('admin:app.request')}</DialogTitle>
        </DialogHeader>
        <div className='grid gap-4'>
          <div className='grid gap-1.5'>
            <Label htmlFor='app-version'>{t('admin:app.dialog.version')}</Label>
            <Select
              value={version}
              onValueChange={value => {
                // Radix may report '' while the hidden native select mounts.
                if (!value) return;

                setVersion(value);
                setIsInStore(false);
              }}
            >
              <SelectTrigger id='app-version' className='w-full'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {versions.map(item => (
                  <SelectItem key={item.version} value={item.version}>
                    {t('admin:app.dialog.versionOption', { version: item.version, count: item.people })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div role='radiogroup' aria-label={t('admin:app.dialog.when')} className='grid gap-2 text-sm [&>label]:m-0'>
            <ChoiceCard
              name='app-update-mode'
              title={t('admin:app.dialog.notice')}
              hint={t('admin:app.dialog.noticeHint')}
              checked={isNotice}
              onSelect={() => setMode('notice')}
            />
            <ChoiceCard
              name='app-update-mode'
              title={t('admin:app.dialog.block')}
              hint={t('admin:app.dialog.blockHint')}
              checked={!isNotice}
              onSelect={() => setMode('block')}
            />
          </div>

          {isNotice ? (
            <div role='group' aria-labelledby='app-deadline' className='grid gap-1.5'>
              <span id='app-deadline' className='text-sm font-medium'>
                {t('admin:app.dialog.deadline')}
              </span>
              <DatePicker
                boundary='local'
                date={parseCalendarDay(deadline)}
                disabled={{ before: addDays(today, 1) }}
                startMonth={today}
                endMonth={addMonths(today, 12)}
                onDateChange={date => date && setDeadline(toCalendarDay(date))}
              />
            </div>
          ) : null}

          <p
            role='status'
            className={cn(
              'm-0 rounded-lg px-3.5 py-3 text-sm',
              isNotice ? 'bg-warning-50 text-warning-900' : 'bg-alert-50 text-alert-800',
            )}
          >
            {impact}
          </p>

          <Label className='flex items-start gap-3 leading-snug font-normal'>
            <Checkbox
              className='mt-0.5'
              checked={isInStore}
              onCheckedChange={checked => setIsInStore(checked === true)}
            />
            <span>{t('admin:app.dialog.inStore', { version })}</span>
          </Label>

          <DialogFooter>
            <Button type='button' color='primary' variant='outlined' disabled={isLoading} onClick={onClose}>
              {t('admin:app.cancel')}
            </Button>
            <Button
              type='button'
              color='primary'
              variant='solid'
              disabled={!version || !isInStore || isLoading}
              onClick={() => void save()}
            >
              {t(
                isLoading
                  ? 'admin:app.saving'
                  : isNotice
                    ? 'admin:app.dialog.saveNotice'
                    : 'admin:app.dialog.saveBlock',
              )}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
