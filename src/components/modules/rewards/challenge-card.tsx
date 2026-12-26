import { useTranslation } from 'react-i18next';

import { challengeText, dayRange } from './reward-text';
import { RewardsCard } from './rewards-card';
import { RewardsProgress } from './rewards-progress';
import { ShareButton } from './share-button';

import type { Achievement } from './share-achievement-dialog';
import type { RewardChallengeProgress } from '@core/api';

interface ChallengeCardProps {
  challenge: RewardChallengeProgress;
  /** False for a guardian looking at a minor. */
  isSelf: boolean;
  onShare?: (achievement: Achievement) => void;
}

/** One challenge and how far the person is. */
export function ChallengeCard({ challenge, isSelf, onShare }: ChallengeCardProps) {
  const { t } = useTranslation();
  const { name, target, current, is_completed: isCompleted } = challenge;
  const suffix = isSelf ? '' : 'For';
  const progress = challengeText(t, 'rewards:challenge.progress', challenge, target, current);

  return (
    <RewardsCard contentClassName='gap-2'>
      <div className='flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1'>
        <p className='m-0 text-sm text-muted-foreground'>
          {t('rewards:challenge.label', {
            dates: dayRange(challenge.starts_on, challenge.ends_on),
          })}
        </p>
        <strong className='text-sm font-semibold text-primary'>
          {t('rewards:challenge.points', { count: challenge.points })}
        </strong>
      </div>
      <h3 className='m-0 text-lg font-semibold'>{name}</h3>
      <p className='m-0 text-sm'>
        {challenge.description ?? challengeText(t, 'rewards:challenge.goal', challenge, target)}
      </p>
      <RewardsProgress label={progress} current={current} target={target} />
      <p className='m-0 text-sm text-muted-foreground'>
        {isCompleted ? t(`rewards:challenge.completed${suffix}`, { progress }) : progress}
      </p>
      {challenge.needs_paid_class ? (
        <p className='m-0 text-sm'>{t(`rewards:challenge.needsPaidClass${suffix}`)}</p>
      ) : null}
      {isCompleted && onShare ? (
        <ShareButton name={name} onClick={() => onShare({ title: name, detail: t('rewards:share.challengeDetail') })} />
      ) : null}
    </RewardsCard>
  );
}
