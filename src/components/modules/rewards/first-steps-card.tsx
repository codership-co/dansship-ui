import { useTranslation } from 'react-i18next';
import { LuCheck } from 'react-icons/lu';

import { RewardsCard } from './rewards-card';

import { cn } from '@helpers';

import type { RewardFirstSteps } from '@core/api';

interface FirstStepsCardProps {
  firstSteps: RewardFirstSteps;
  /** False for a guardian looking at a minor. */
  isSelf: boolean;
  name: string;
}

/** «Primeros pasos» of someone new. */
export function FirstStepsCard({ firstSteps, isSelf, name }: FirstStepsCardProps) {
  const { t } = useTranslation();
  const suffix = isSelf ? '' : 'For';

  return (
    <RewardsCard contentClassName='gap-2'>
      <div className='flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1'>
        <h3 className='m-0 text-lg font-semibold'>{t(`rewards:firstSteps.title${suffix}`, { name })}</h3>
        <strong className='text-sm font-semibold text-primary'>
          {t('rewards:firstSteps.points', { count: firstSteps.points })}
        </strong>
      </div>
      <ul className='m-0 list-none divide-y p-0'>
        {firstSteps.steps.map(step => (
          <li key={step.code} className='flex items-center gap-3 py-3 text-sm'>
            <span
              aria-hidden='true'
              className={cn(
                'grid size-6 flex-none place-items-center rounded-full border',
                step.is_done ? 'border-primary bg-primary text-white' : 'border-gray-300',
              )}
            >
              {step.is_done ? <LuCheck className='size-4' /> : null}
            </span>
            <span className='flex-1'>{t(`rewards:firstSteps.${step.code}${suffix}`)}</span>
            {step.is_done ? <span className='text-muted-foreground'>{t('rewards:firstSteps.done')}</span> : null}
          </li>
        ))}
      </ul>
    </RewardsCard>
  );
}
