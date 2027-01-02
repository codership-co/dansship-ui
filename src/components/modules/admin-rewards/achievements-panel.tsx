import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { longDay, MedalImage, rewardErrorText } from '../rewards';

import { AchievementFormDialog, type AchievementFormTarget } from './achievement-form-dialog';

import { SpinnerLoader } from '@components/loaders';
import { ListPagination } from '@components/navigation';
import { Switch, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { DansshipAPI, type AdminAchievement } from '@core/api';
import { useCallablePromise, usePagedList, usePromise } from '@hooks';

const NO_RESULT = '–';

async function loadFormData() {
  const [types, options, settings] = await Promise.all([
    DansshipAPI.rewardsAdmin.getMedalTypes(),
    DansshipAPI.rewardsAdmin.getAchievementOptions(),
    DansshipAPI.rewardsAdmin.getSettings(),
  ]);

  return types.ok && options.ok && settings.ok
    ? { types: types.data, options: options.data, graceDays: settings.data.free_class_grace_days }
    : null;
}

/** «Logros»: what each person can win (ADR-099). */
export function AchievementsPanel() {
  const { t, i18n } = useTranslation();
  const [target, setTarget] = useState<AchievementFormTarget | null>(null);
  const { items, total, page, pageSize, setPage, isLoading, hasError, reload } = usePagedList<AdminAchievement>(
    params => DansshipAPI.rewardsAdmin.getAchievements(params),
  );
  const { response: formData, isLoading: isLoadingForm, error: formError } = usePromise(loadFormData);
  const hasFormFailed = Boolean(formError) || (formData === null && !isLoadingForm && !isLoading && items.length > 0);
  const { call: setActive, isLoading: isToggling } = useCallablePromise(({ id, is_active }: AdminAchievement) =>
    DansshipAPI.rewardsAdmin.setAchievementActive(id, !is_active),
  );

  const toggle = async (achievement: AdminAchievement) => {
    const { ok, error } = await setActive(achievement);

    if (ok) toast.success(t(`rewards:admin.achievements.${achievement.is_active ? 'deactivated' : 'activated'}`));
    else toast.error(rewardErrorText(i18n, error, 'rewards:admin.actionFailed'));

    void reload();
  };

  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='m-0 flex-1 basis-72 text-sm text-muted-foreground'>{t('rewards:admin.achievements.intro')}</p>
        <Button
          type='button'
          color='primary'
          variant='solid'
          size='small'
          disabled={!formData?.types.length}
          onClick={() => setTarget({ mode: 'create' })}
        >
          {t('rewards:admin.achievements.create')}
        </Button>
      </div>
      {formData && !formData.types.length ? (
        <p role='status' className='m-0 text-sm font-medium'>
          {t('rewards:admin.achievements.needsType')}
        </p>
      ) : null}

      {isLoading && !items.length ? (
        <div className='flex justify-center py-8'>
          <SpinnerLoader />
        </div>
      ) : hasError || hasFormFailed ? (
        <p className='py-8 text-center text-sm text-muted-foreground'>{t('rewards:admin.loadFailed')}</p>
      ) : !items.length ? (
        <p className='py-8 text-center text-sm text-muted-foreground'>{t('rewards:admin.achievements.empty')}</p>
      ) : (
        <div className='rounded-md border border-border bg-white'>
          <Table>
            <TableHeader>
              <TableRow>
                {(['medal', 'name', 'goal', 'points', 'winners', 'active'] as const).map(column => (
                  <TableHead key={column}>{t(`rewards:admin.achievements.columns.${column}`)}</TableHead>
                ))}
                <TableHead className='text-right'>{t('rewards:admin.columns.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map(item => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className='flex items-center gap-1.5'>
                      {item.medal_type.levels.map(level => (
                        <MedalImage
                          key={level.level}
                          medal={{ ...level, shape: item.medal_type.shape }}
                          className='size-9'
                        />
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className='min-w-40 whitespace-normal'>
                    <p className='m-0 font-semibold'>{item.name}</p>
                    <p className='m-0 text-sm text-muted-foreground'>
                      {t(`rewards:admin.achievements.audience.${item.audience}`)}
                    </p>
                  </TableCell>
                  <TableCell className='min-w-48 whitespace-normal'>
                    <p className='m-0'>
                      {t(`rewards:admin.achievements.goal.${item.metric}`, {
                        goals: item.levels.map(level => level.goal).join(' · '),
                        count: item.levels.at(-1)?.goal ?? 0,
                        date: item.limit_date ? longDay(item.limit_date) : '',
                        event: item.event_name,
                        type: item.participant_type_name,
                      })}
                    </p>
                    <p className='m-0 text-sm text-muted-foreground'>
                      {item.counts_from
                        ? t('rewards:admin.achievements.since', { date: longDay(item.counts_from) })
                        : t(`rewards:admin.achievements.periods.${item.period}`)}
                    </p>
                  </TableCell>
                  <TableCell>{item.levels.map(level => level.points).join(' · ')}</TableCell>
                  <TableCell>{item.winners ?? NO_RESULT}</TableCell>
                  <TableCell>
                    <Switch
                      className='data-[state=unchecked]:bg-gray-300'
                      aria-label={t('rewards:admin.achievements.activate', { name: item.name })}
                      checked={item.is_active}
                      disabled={isToggling || isLoading}
                      onCheckedChange={() => void toggle(item)}
                    />
                  </TableCell>
                  <TableCell>
                    <div className='flex justify-end gap-2'>
                      <Button
                        type='button'
                        color='primary'
                        variant='text'
                        size='small'
                        aria-label={t('rewards:admin.achievements.editFor', { name: item.name })}
                        disabled={!formData}
                        onClick={() => setTarget({ mode: 'edit', achievement: item })}
                      >
                        {t('rewards:admin.achievements.edit')}
                      </Button>
                      <Button
                        type='button'
                        color='primary'
                        variant='outlined'
                        size='small'
                        aria-label={t('rewards:admin.achievements.duplicateFor', { name: item.name })}
                        disabled={!formData}
                        onClick={() => setTarget({ mode: 'duplicate', achievement: item })}
                      >
                        {t('rewards:admin.achievements.duplicate')}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <ListPagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      {formData ? (
        <AchievementFormDialog
          target={target}
          {...formData}
          onClose={() => setTarget(null)}
          onSaved={mode => {
            setTarget(null);

            // The newest one goes first.
            if (mode !== 'edit' && page !== 1) setPage(1);
            else void reload();
          }}
        />
      ) : null}
    </div>
  );
}
