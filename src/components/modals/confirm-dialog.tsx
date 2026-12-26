import type { ReactNode } from 'react';

import { Button } from 'polpo/components';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@components/ui/dialog';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'default' | 'destructive';
  isLoading?: boolean;
  /** Text of the confirm button while loading. */
  loadingLabel?: string;
  /** Renders above polpo AsideModal (z-index 1000). */
  elevated?: boolean;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'default',
  isLoading = false,
  loadingLabel = 'Processing...',
  elevated = false,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={nextOpen => {
        if (isLoading && !nextOpen) return;

        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        className={elevated ? 'z-[1002] sm:max-w-106.25' : 'sm:max-w-106.25'}
        overlayClassName={elevated ? 'z-[1001]' : undefined}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <DialogFooter>
          <Button
            color='primary'
            variant='outlined'
            type='button'
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            {cancelLabel}
          </Button>
          <Button
            color={confirmVariant === 'destructive' ? 'alert' : 'primary'}
            variant='solid'
            type='button'
            onClick={() => void onConfirm()}
            disabled={isLoading}
          >
            {isLoading ? loadingLabel : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
