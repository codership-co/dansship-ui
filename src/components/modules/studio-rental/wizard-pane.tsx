import { Button } from 'polpo/components';
import { type ReactNode } from 'react';

import { cn } from '@helpers';

export const PANE_BODY = 'px-5 pt-5 pb-6 sm:px-8 md:pt-8';
export const PANE_FOOTER =
  'sticky bottom-0 z-10 border-t border-border bg-white px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-8';

export function PaneHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className='grid gap-1 pr-10'>
      <h3 className='m-0 text-primary'>{title}</h3>
      {subtitle ? <p className='m-0 text-sm text-muted-foreground'>{subtitle}</p> : null}
    </header>
  );
}

interface WizardPaneProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footTitle: string;
  footText: string;
  isFootWarning?: boolean;
  back: { label: string; onClick: () => void; disabled?: boolean };
  next: { label: string; onClick: () => void; disabled: boolean; isLoading?: boolean };
}

/** One step of the rental: scrolling content and a fixed foot with what is chosen and the price. */
export function WizardPane({
  title,
  subtitle,
  children,
  footTitle,
  footText,
  isFootWarning = false,
  back,
  next,
}: WizardPaneProps) {
  return (
    <div className='flex min-h-full shrink-0 flex-col'>
      <div className={cn('flex flex-1 flex-col gap-5', PANE_BODY)}>
        <PaneHeading title={title} subtitle={subtitle} />
        {children}
      </div>
      <div className={cn('flex flex-col gap-3 md:flex-row md:items-center md:justify-between', PANE_FOOTER)}>
        <div className='min-w-0' aria-live='polite'>
          <p className='m-0 text-sm font-semibold'>{footTitle}</p>
          <p className={cn('m-0 text-sm', isFootWarning ? 'font-semibold text-alert-800' : 'text-muted-foreground')}>
            {footText}
          </p>
        </div>
        <div className='flex shrink-0 gap-2'>
          <Button
            type='button'
            color='primary'
            variant='outlined'
            className='min-h-11 flex-1 md:flex-none'
            disabled={next.isLoading || back.disabled}
            onClick={back.onClick}
          >
            {back.label}
          </Button>
          <Button
            type='button'
            color='primary'
            variant='solid'
            className='min-h-11 flex-1 md:flex-none'
            disabled={next.disabled}
            isLoading={next.isLoading}
            onClick={next.onClick}
          >
            {next.label}
          </Button>
        </div>
      </div>
    </div>
  );
}

interface OptionCardProps {
  label: string;
  hint: string;
  price?: string;
  isSelected: boolean;
  onSelect: () => void;
}

export function OptionCard({ label, hint, price, isSelected, onSelect }: OptionCardProps) {
  return (
    <button
      type='button'
      aria-pressed={isSelected}
      onClick={onSelect}
      className={cn(
        'flex min-h-14 w-full cursor-pointer flex-col justify-between gap-x-3.5 gap-y-1 rounded-xl border px-4 py-3.5 text-left text-sm sm:flex-row sm:items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        isSelected ? 'border-primary bg-tertiary-100 ring-1 ring-primary ring-inset' : 'border-border bg-white',
      )}
    >
      <span>
        <strong className='block text-[15px]'>{label}</strong>
        {hint}
      </span>
      {price ? <span className='shrink-0 font-semibold'>{price}</span> : null}
    </button>
  );
}
