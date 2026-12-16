import { LuCake } from 'react-icons/lu';

import { cn } from '@helpers';

/** Cake mark next to a name on someone's birthday (ADR-075). `label` is its accessible text. */
export function BirthdayCake({ label, className }: { label: string; className?: string }) {
  return (
    <span
      role='img'
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-5.5 shrink-0 items-center justify-center rounded-full bg-tertiary-100 text-tertiary-700',
        className,
      )}
    >
      <LuCake className='size-3.5' aria-hidden />
    </span>
  );
}
