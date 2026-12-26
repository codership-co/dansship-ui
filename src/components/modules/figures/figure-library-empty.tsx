import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { PageURLS } from '@core/constants';

/** Shown while the academy has no figures loaded; a filter without results has its own message. */
export const FigureLibraryEmpty = () => {
  const { t } = useTranslation();

  return (
    <section className='grid justify-items-center gap-4 rounded-3xl bg-surface-container-low px-6 py-16 text-center'>
      <h2 className='m-0 text-header4 text-primary'>{t('browse:catalog.emptyLibrary.title')}</h2>
      <p className='m-0 max-w-md text-muted-foreground'>{t('browse:catalog.emptyLibrary.message')}</p>
      <Link to={PageURLS.classes} viewTransition>
        <Button color='primary'>{t('browse:catalog.emptyLibrary.cta')}</Button>
      </Link>
    </section>
  );
};
