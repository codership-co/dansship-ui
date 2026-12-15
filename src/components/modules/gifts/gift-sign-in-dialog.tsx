import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { LuGift } from 'react-icons/lu';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@components/ui/dialog';

interface GiftSignInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSignIn: () => void;
  onSignUp: () => void;
}

/**
 * Asked only when a signed-out person taps «Reclamar regalo» (ADR-074). It never
 * shows the gift's email: she signs in with the one the gift was sent to.
 */
export function GiftSignInDialog({ open, onOpenChange, onSignIn, onSignUp }: GiftSignInDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-120'>
        <DialogHeader className='items-center text-center sm:text-center'>
          <span className='grid size-14 place-items-center rounded-full bg-primary-100 text-primary'>
            <LuGift className='size-7' aria-hidden />
          </span>
          <DialogTitle className='font-title text-2xl text-primary'>{t('gifts:signIn.title')}</DialogTitle>
          <DialogDescription>{t('gifts:signIn.body')}</DialogDescription>
        </DialogHeader>
        <div className='grid gap-2'>
          <Button color='primary' variant='solid' onClick={onSignIn}>
            {t('gifts:signIn.signIn')}
          </Button>
          <Button color='primary' variant='outlined' onClick={onSignUp}>
            {t('gifts:signIn.signUp')}
          </Button>
          <Button color='primary' variant='text' size='small' onClick={() => onOpenChange(false)}>
            {t('gifts:signIn.notNow')}
          </Button>
        </div>
        <p className='m-0 text-center text-xs text-muted-foreground'>{t('gifts:signIn.comeBack')}</p>
      </DialogContent>
    </Dialog>
  );
}
