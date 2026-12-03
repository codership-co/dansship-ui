import type { ReactNode } from 'react';

import { LuInfo } from 'react-icons/lu';

import { cn } from '@helpers';

/** A short notice on the event screens (public, admin and collaborator). */
export function EventNote({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warning' }) {
  return (
    <div
      role='note'
      className={cn(
        'flex items-start gap-2.5 rounded-xl border p-3',
        tone === 'warning' ? 'border-warning-300 bg-warning-50' : 'border-transparent bg-secondary',
      )}
    >
      <LuInfo className='mt-0.5 size-4 shrink-0' aria-hidden />
      <p className='m-0 min-w-0 text-sm leading-relaxed break-words'>{children}</p>
    </div>
  );
}
