import { Button } from 'polpo/components';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { type MedalLook } from './medal-image';
import { shareCardImage } from './share-card-image';

import { SpinnerLoader } from '@components/loaders';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@components/ui';

/** What the card says: «9 semanas seguidas», «bailando en Dansship». */
export interface Achievement {
  title: string;
  detail: string;
  /** Its medal, drawn above the texts. */
  medal?: MedalLook;
}

interface ShareAchievementDialogProps {
  /** Null keeps it closed. */
  achievement: Achievement | null;
  /** How the person likes to be called. */
  name: string;
  referralCode: string | null;
  onClose: () => void;
}

/** «Comparte tu logro»: an image made on the device, to share or download. */
export function ShareAchievementDialog({ achievement, name, referralCode, onClose }: ShareAchievementDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={achievement !== null} onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent aria-describedby={undefined} className='max-h-[95dvh] overflow-y-auto sm:max-w-sm'>
        <DialogHeader>
          <DialogTitle>{t('rewards:share.title')}</DialogTitle>
        </DialogHeader>
        {achievement ? (
          <ShareCard achievement={achievement} name={name} referralCode={referralCode} onClose={onClose} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

interface ShareCardProps extends ShareAchievementDialogProps {
  achievement: Achievement;
}

function ShareCard({ achievement: { title, detail, medal }, name, referralCode, onClose }: ShareCardProps) {
  const { t } = useTranslation();
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const who = name ? t('rewards:share.who', { name }) : t('rewards:share.whoNoName');
  const invite = t('rewards:share.invite');
  const fileName = `${t('rewards:share.fileName')}.png`;

  useEffect(() => {
    let isCurrent = true;
    let url: string | undefined;

    shareCardImage({ who, title, detail, invite, referralCode, medal })
      .then(blob => {
        if (!isCurrent) return;

        url = URL.createObjectURL(blob);
        setImage({
          file: new File([blob], fileName, { type: blob.type }),
          url,
        });
      })
      .catch(() => {
        if (isCurrent) setHasFailed(true);
      });

    return () => {
      isCurrent = false;

      if (url) URL.revokeObjectURL(url);
    };
  }, [who, title, detail, invite, referralCode, medal, fileName]);

  // Phones share files; most computers can only download them.
  const canShareFile = image !== null && Boolean(navigator.canShare?.({ files: [image.file] }));

  const share = async () => {
    if (!image) return;

    try {
      await navigator.share({ files: [image.file] });
      onClose();
    } catch (error) {
      // Closing the phone's menu is not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) toast.error(t('rewards:share.shareFailed'));
    }
  };

  const download = () => {
    if (!image) return;

    const link = document.createElement('a');
    link.href = image.url;
    link.download = fileName;
    link.click();
  };

  return (
    <>
      {image ? (
        <img
          src={image.url}
          alt={t('rewards:share.alt', { who, title, detail })}
          className='mx-auto aspect-[9/16] max-h-[55dvh] rounded-2xl'
        />
      ) : hasFailed ? (
        <p role='alert' className='m-0 py-8 text-center text-sm'>
          {t('rewards:share.failed')}
        </p>
      ) : (
        <div className='grid h-[55dvh] place-content-center'>
          <SpinnerLoader message={t('rewards:share.preparing')} />
        </div>
      )}
      <div className='grid gap-2'>
        {canShareFile ? (
          <Button type='button' color='primary' variant='solid' className='w-full' onClick={() => void share()}>
            {t('rewards:share.action')}
          </Button>
        ) : null}
        <Button
          type='button'
          color='primary'
          variant={canShareFile ? 'outlined' : 'solid'}
          className='w-full'
          disabled={!image}
          onClick={download}
        >
          {t('rewards:share.download')}
        </Button>
        <Button type='button' color='primary' variant='text' className='w-full' onClick={onClose}>
          {t('rewards:share.close')}
        </Button>
      </div>
    </>
  );
}
