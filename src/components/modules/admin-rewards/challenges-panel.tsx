import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { challengeText, dayRange, rewardErrorText } from '../rewards';

import { ChallengeFormDialog, type ChallengeFormTarget } from './challenge-form-dialog';

import { SpinnerLoader } from '@components/loaders';
import { ListPagination } from '@components/navigation';
import { Switch, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { DansshipAPI, type AdminRewardChallenge } from '@core/api';
import { useCallablePromise, usePagedList, usePromise } from '@hooks';

const NO_RESULT = '–';

/** «Retos»: every challenge, the current ones and the previous ones. */
export function ChallengesPanel() {
  const { t, i18n } = useTranslation();
  const [target, setTarget] = useState<ChallengeFormTarget | null>(null);
  const { items, total, page, pageSize, setPage, isLoading, hasError, reload } = usePagedList<AdminRewardChallenge>(
    params => DansshipAPI.rewardsAdmin.getChallenges(params),
  );
  const { response: settings } = usePromise(() => DansshipAPI.rewardsAdmin.getSettings());
  const { call: setActive, isLoading: isToggling } = useCallablePromise(({ id, is_active }: AdminRewardChallenge) =>
    DansshipAPI.rewardsAdmin.setChallengeActive(id, !is_active),
  );

  const toggle = async (challenge: AdminRewardChallenge) => {
    const { ok, error } = await setActive(challenge);

    if (ok) toast.success(t(`rewards:admin.challenges.${challenge.is_active ? 'deactivated' : 'activated'}`));
    else toast.error(rewardErrorText(i18n, error, 'rewards:admin.actionFailed'));

    void reload();
  };

  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='m-0 flex-1 basis-72 text-sm text-muted-foreground'>{t('rewards:admin.challenges.intro')}</p>
        <Button
          type='button'
          color='primary'
          variant='solid'
          size='small'
          disabled={!settings?.ok}
          onClick={() => setTarget({ mode: 'create' })}
        >
          {t('rewards:admin.challenges.create')}
        </Button>
      </div>

      {isLoading && !items.length ? (
        <div className='flex justify-center py-8'>
          <SpinnerLoader />
        </div>
      ) : hasError || settings?.ok === false ? (
        <p className='py-8 text-center text-sm text-muted-foreground'>{t('rewards:admin.loadFailed')}</p>
      ) : !items.length ? (
        <p className='py-8 text-center text-sm text-muted-foreground'>{t('rewards:admin.challenges.empty')}</p>
      ) : (
        <div className='rounded-md border border-border bg-white'>
          <Table>
            <TableHeader>
              <TableRow>
                {(['name', 'dates', 'points', 'participants', 'completed', 'status', 'active'] as const).map(column => (
                  <TableHead key={column}>{t(`rewards:admin.challenges.columns.${column}`)}</TableHead>
                ))}
                <TableHead className='text-right'>{t('rewards:admin.columns.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map(item => (
                <TableRow key={item.id}>
                  <TableCell className='min-w-48 whitespace-normal'>
                    <p className='m-0 font-semibold'>{item.name}</p>
                    <p className='m-0 text-sm text-muted-foreground'>
                      {challengeText(t, 'rewards:admin.challenges.goal', item, item.goal)}
                    </p>
                  </TableCell>
                  <TableCell>
                    {t('rewards:admin.challenges.dates', {
                      range: dayRange(item.starts_on, item.ends_on),
                      year: item.ends_on.slice(0, 4),
                    })}
                  </TableCell>
                  <TableCell>{item.points}</TableCell>
                  <TableCell>{item.participants ?? NO_RESULT}</TableCell>
                  <TableCell>{item.completed ?? NO_RESULT}</TableCell>
                  <TableCell>{t(`rewards:admin.challenges.status.${item.status}`)}</TableCell>
                  <TableCell>
                    <Switch
                      className='data-[state=unchecked]:bg-gray-300'
                      aria-label={t('rewards:admin.challenges.activate', {
                        name: item.name,
                      })}
                      checked={item.is_active}
                      disabled={item.status === 'finished' || isToggling || isLoading}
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
                        aria-label={t('rewards:admin.challenges.editFor', {
                          name: item.name,
                        })}
                        disabled={item.status === 'finished' || !settings?.ok}
                        onClick={() => setTarget({ mode: 'edit', challenge: item })}
                      >
                        {t('rewards:admin.challenges.edit')}
                      </Button>
                      <Button
                        type='button'
                        color='primary'
                        variant='outlined'
                        size='small'
                        aria-label={t('rewards:admin.challenges.duplicateFor', {
                          name: item.name,
                        })}
                        disabled={!settings?.ok}
                        onClick={() => setTarget({ mode: 'duplicate', challenge: item })}
                      >
                        {t('rewards:admin.challenges.duplicate')}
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

      <ChallengeFormDialog
        target={target}
        classes={settings?.data?.classes ?? []}
        onClose={() => setTarget(null)}
        onSaved={mode => {
          setTarget(null);

          // A new one is listed by its dates, usually on the first page.
          if (mode !== 'edit' && page !== 1) setPage(1);
          else void reload();
        }}
      />
    </div>
  );
}
