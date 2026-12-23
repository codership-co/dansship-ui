import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { catalogFilterChipVariants } from '@components/modules/figures/figure-catalog-mobile-filters';
import { cn, type PlanClassCount } from '@helpers';

interface PlanClassCountFilterProps {
  counts: Array<number>;
  value: PlanClassCount;
  visiblePlans: number;
  onChange: (value: PlanClassCount) => void;
}

/** Narrows the plan list by classes a month (ADR-079). */
export function PlanClassCountFilter({ counts, value, visiblePlans, onChange }: PlanClassCountFilterProps) {
  const { t } = useTranslation();
  const labelId = useId();
  const options: Array<PlanClassCount> = [...counts, 'all'];

  return (
    <div className='grid gap-3'>
      <p id={labelId} className='m-0 font-semibold'>
        {t('subscriptions:planFilter.title')}
      </p>
      <div role='group' aria-labelledby={labelId} className='flex flex-wrap gap-1 sm:gap-1.5'>
        {options.map(option => (
          <button
            key={option}
            type='button'
            aria-pressed={option === value}
            aria-label={
              option === 'all'
                ? t('subscriptions:planFilter.allLabel')
                : t('subscriptions:planFilter.option', { count: option })
            }
            className={cn(
              catalogFilterChipVariants({ active: option === value }),
              option !== value && 'bg-white ring-1 ring-inset ring-primary/25 hover:bg-primary/5',
              'min-h-11 min-w-10 justify-center px-2.5 text-sm normal-case tracking-normal',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            )}
            onClick={() => onChange(option)}
          >
            {option === 'all' ? t('subscriptions:planFilter.all') : option}
          </button>
        ))}
      </div>
      <p role='status' className='m-0 text-sm text-muted-foreground'>
        {value === 'all'
          ? t('subscriptions:planFilter.resultAll', { count: visiblePlans })
          : t('subscriptions:planFilter.result', {
              count: visiblePlans,
              classes: t('subscriptions:planFilter.option', { count: value }),
            })}
      </p>
    </div>
  );
}
