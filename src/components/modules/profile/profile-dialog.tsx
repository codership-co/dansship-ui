import type { ReactNode } from 'react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@components/ui';
import { cn } from '@helpers';

interface ProfileDialogProps {
  title: string;
  description?: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}

/** Window of «Mi perfil»: title and close stay in sight while its content scrolls. */
export function ProfileDialog({ title, description, onClose, className, children }: Readonly<ProfileDialogProps>) {
  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent
        data-sentry-mask
        // The window takes the focus: on a list of options it would mark one they have not chosen.
        onOpenAutoFocus={event => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
        className={cn(
          'max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-0 p-0 outline-none sm:max-w-xl',
          className,
        )}
        {...(description ? {} : { 'aria-describedby': undefined })}
      >
        <DialogHeader className='px-5 pt-5 pr-14 pb-3 text-left sm:px-6 sm:pr-14'>
          <DialogTitle className='m-0 font-title text-2xl leading-tight font-bold tracking-normal text-primary'>
            {title}
          </DialogTitle>
          {description ? <DialogDescription className='m-0'>{description}</DialogDescription> : null}
        </DialogHeader>
        <div className='grid grid-cols-[minmax(0,1fr)] content-start gap-6 overflow-y-auto px-5 pt-1 pb-6 sm:px-6'>
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
