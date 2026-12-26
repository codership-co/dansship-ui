import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';

/** «Compartir» of one achievement. `name` tells it apart for screen readers. */
export function ShareButton({ name, onClick }: { name: string; onClick: () => void }) {
  const { t } = useTranslation();

  return (
    <div>
      <Button
        type='button'
        color='primary'
        variant='text'
        size='small'
        className='-ml-6'
        aria-label={t('rewards:share.actionFor', { name })}
        onClick={onClick}
      >
        {t('rewards:share.action')}
      </Button>
    </div>
  );
}
