import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DeleteAccountDialog } from './delete-account-dialog';

/** «Zona de peligro» of Mi perfil: where the person deletes their own account (ADR-096). */
export function DangerZone() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section className='grid content-start gap-3.5' aria-labelledby='danger-zone'>
      <h2 id='danger-zone' className='m-0 font-title text-2xl leading-tight font-bold tracking-normal text-primary'>
        {t('profile:deletion.zone')}
      </h2>
      <div className='flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-alert-700 bg-white p-4'>
        <div className='min-w-0'>
          <h3 className='m-0 font-main text-[15px] leading-snug font-semibold tracking-normal'>
            {t('profile:deletion.title')}
          </h3>
          <p className='m-0 text-sm text-muted-foreground'>{t('profile:deletion.zoneHint')}</p>
        </div>
        <Button
          variant='outlined'
          color='alert'
          size='small'
          className='min-h-11 flex-none'
          onClick={() => setIsOpen(true)}
        >
          {t('profile:deletion.open')}
        </Button>
      </div>
      {isOpen ? <DeleteAccountDialog onClose={() => setIsOpen(false)} /> : null}
    </section>
  );
}
