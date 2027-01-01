import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';

import { MedalImage } from './medal-image';
import { newMedalDetail, nextLevelText } from './reward-text';

import { Dialog, DialogContent, DialogTitle } from '@components/ui';

import type { NewRewardMedal } from '@core/api';

interface MedalCelebrationDialogProps {
  medal: NewRewardMedal;
  isOpen: boolean;
  /** Place of this medal among the ones to celebrate, from 1. */
  position: number;
  total: number;
  onShare: () => void;
  onNext: () => void;
  onSeeMedals: () => void;
  onClose: () => void;
}

/** «¡Ganaste una medalla!» (ADR-099). A guardian sees the ones of their minors, without sharing. */
export function MedalCelebrationDialog({
  medal,
  isOpen,
  position,
  total,
  onShare,
  onNext,
  onSeeMedals,
  onClose,
}: MedalCelebrationDialogProps) {
  const { t } = useTranslation();
  const { person_name: personName } = medal;
  const detail = newMedalDetail(t, medal);
  const nextLevel = nextLevelText(t, medal);
  const isLast = position >= total;

  return (
    <Dialog open={isOpen} onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent
        aria-describedby={undefined}
        className='max-h-[95dvh] justify-items-center overflow-y-auto text-center sm:max-w-sm'
      >
        <DialogTitle className='px-9 text-base leading-snug font-semibold text-balance'>
          {personName ? t('rewards:celebration.titleFor', { name: personName }) : t('rewards:celebration.title')}
        </DialogTitle>
        <MedalImage medal={medal} className='size-42' />
        <div className='grid gap-1.5'>
          <p className='m-0 font-title text-3xl leading-tight font-bold text-balance text-primary'>{medal.name}</p>
          {detail ? <p className='m-0 text-sm font-semibold'>{detail}</p> : null}
        </div>
        {medal.message ? <p className='m-0 text-base text-balance'>{medal.message}</p> : null}
        {medal.points > 0 ? (
          <p className='m-0 rounded-full bg-primary-100 px-4 py-2 text-sm font-bold text-primary'>
            {t('rewards:celebration.points', { count: medal.points })}
          </p>
        ) : null}
        {nextLevel ? <p className='m-0 text-sm text-balance text-muted-foreground'>{nextLevel}</p> : null}
        <div className='grid w-full gap-2'>
          {medal.can_share ? (
            <Button type='button' color='primary' variant='solid' className='w-full' onClick={onShare}>
              {t('rewards:share.action')}
            </Button>
          ) : null}
          <Button
            type='button'
            color='primary'
            variant={medal.can_share ? 'outlined' : 'solid'}
            className='w-full'
            onClick={isLast ? onSeeMedals : onNext}
          >
            {isLast
              ? t(personName ? 'rewards:celebration.seeAll' : 'rewards:celebration.seeMine')
              : t('rewards:celebration.following', { current: position + 1, total })}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
