import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { MedalImage, RewardsCard } from '../rewards';

import { MedalTypeFormDialog } from './medal-type-form-dialog';

import { SpinnerLoader } from '@components/loaders';
import { DansshipAPI, type AdminMedalType } from '@core/api';
import { usePromise } from '@hooks';

/** «Tipos de medalla»: how the medals look (ADR-099). */
export function MedalTypesPanel() {
  const { t } = useTranslation();
  const [target, setTarget] = useState<AdminMedalType | 'new' | null>(null);
  const { response, isLoading, reFetch } = usePromise(() => DansshipAPI.rewardsAdmin.getMedalTypes());
  const types = response?.ok ? response.data : null;

  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='m-0 flex-1 basis-72 text-sm text-muted-foreground'>{t('rewards:admin.medalTypes.intro')}</p>
        <Button type='button' color='primary' variant='solid' size='small' onClick={() => setTarget('new')}>
          {t('rewards:admin.medalTypes.create')}
        </Button>
      </div>

      {!types && (isLoading || !response) ? (
        <div className='flex justify-center py-8'>
          <SpinnerLoader />
        </div>
      ) : !types ? (
        <p className='py-8 text-center text-sm text-muted-foreground'>{t('rewards:admin.loadFailed')}</p>
      ) : !types.length ? (
        <p className='py-8 text-center text-sm text-muted-foreground'>{t('rewards:admin.medalTypes.empty')}</p>
      ) : (
        <ul className='m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0 sm:grid-cols-2'>
          {types.map(type => (
            <li key={type.id}>
              <RewardsCard className='h-full' contentClassName='gap-3'>
                <div className='flex flex-wrap items-center gap-3'>
                  {type.levels.map(level => (
                    <MedalImage key={level.level} medal={{ ...level, shape: type.shape }} className='size-18' />
                  ))}
                </div>
                <div>
                  <h3 className='m-0 text-lg font-semibold'>{type.name}</h3>
                  <p className='m-0 text-sm text-muted-foreground'>
                    {t('rewards:admin.medalTypes.info', {
                      shape: t(`rewards:admin.medalTypes.shapes.${type.shape}`),
                      levels: t(`rewards:admin.medalTypes.podium.${type.has_podium ? 'all' : 'gold'}`),
                    })}
                  </p>
                  <p className='m-0 text-sm text-muted-foreground'>
                    {type.achievements
                      ? t('rewards:admin.medalTypes.used', { count: type.achievements })
                      : t('rewards:admin.medalTypes.unused')}
                  </p>
                </div>
                <div>
                  <Button
                    type='button'
                    color='primary'
                    variant='outlined'
                    size='small'
                    aria-label={t('rewards:admin.medalTypes.editFor', { name: type.name })}
                    onClick={() => setTarget(type)}
                  >
                    {t('rewards:admin.medalTypes.edit')}
                  </Button>
                </div>
              </RewardsCard>
            </li>
          ))}
        </ul>
      )}

      <MedalTypeFormDialog
        target={target}
        onClose={() => setTarget(null)}
        onSaved={() => {
          setTarget(null);
          void reFetch();
        }}
      />
    </div>
  );
}
