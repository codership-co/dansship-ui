import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { LuCheck } from 'react-icons/lu';
import { useNavigate } from 'react-router';

import { PageURLS } from '@core/constants';

/** «¡Regalo reclamado!» with the way to book a first class (ADR-074). */
export function GiftClaimSuccess({ planName }: { planName: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div role='status' className='flex flex-col items-center gap-2.5 px-1 py-2 text-center'>
      <span className='grid size-13 place-items-center rounded-full bg-primary text-white'>
        <LuCheck className='size-6.5' aria-hidden />
      </span>
      <p className='m-0 font-title text-xl font-bold text-primary'>{t('gifts:success.title')}</p>
      <p className='m-0 text-sm text-muted-foreground'>{t('gifts:success.body', { plan: planName })}</p>
      <Button color='primary' variant='solid' onClick={() => navigate(PageURLS.classes, { viewTransition: true })}>
        {t('gifts:success.bookClass')}
      </Button>
    </div>
  );
}
