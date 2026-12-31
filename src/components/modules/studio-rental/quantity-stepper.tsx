import { LuMinus, LuPlus } from 'react-icons/lu';

import { cn } from '@helpers';

interface QuantityStepperProps {
  label: string;
  value: string | number;
  lessLabel: string;
  moreLabel: string;
  canLess: boolean;
  canMore: boolean;
  onLess: () => void;
  onMore: () => void;
  valueClassName?: string;
}

const STEP_BUTTON =
  'grid size-11 cursor-pointer place-content-center rounded-lg text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default disabled:text-gray-300';

export function QuantityStepper({
  label,
  value,
  lessLabel,
  moreLabel,
  canLess,
  canMore,
  onLess,
  onMore,
  valueClassName,
}: QuantityStepperProps) {
  return (
    <div role='group' aria-label={label} className='inline-flex items-center rounded-lg border border-border bg-white'>
      <button type='button' className={STEP_BUTTON} aria-label={lessLabel} disabled={!canLess} onClick={onLess}>
        <LuMinus aria-hidden />
      </button>
      <span aria-live='polite' className={cn('min-w-8 text-center text-sm font-semibold', valueClassName)}>
        {value}
      </span>
      <button type='button' className={STEP_BUTTON} aria-label={moreLabel} disabled={!canMore} onClick={onMore}>
        <LuPlus aria-hidden />
      </button>
    </div>
  );
}
