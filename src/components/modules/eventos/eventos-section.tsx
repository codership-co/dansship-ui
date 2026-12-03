import { useTranslation } from 'react-i18next';

import { EventoCard } from './evento-card';

import { SpinnerLoader } from '@components/loaders';
import { ListPagination } from '@components/navigation';
import { DansshipAPI, type EventCatalogSection } from '@core/api';
import { usePagedList } from '@hooks';

/** One section of "Eventos", paged on its own. Past events are hidden while there are none. */
export function EventosSection({ section }: { section: EventCatalogSection }) {
  const { t } = useTranslation();
  const catalog = usePagedList(params => DansshipAPI.eventos.listCatalogPage({ ...params, section }));

  if (section === 'past' && catalog.items.length === 0) {
    return null;
  }

  return (
    <section className='mt-8 grid gap-6'>
      <h2 className='m-0 text-header4'>{t(`eventos:list.${section}`)}</h2>
      {catalog.isLoading ? (
        <SpinnerLoader />
      ) : catalog.items.length === 0 ? (
        <p className='m-0 text-muted-foreground'>{t('eventos:list.emptyUpcoming')}</p>
      ) : (
        <>
          <div className='grid gap-6 sm:grid-cols-2 xl:grid-cols-3'>
            {catalog.items.map(card => (
              <EventoCard key={`${card.kind}-${card.id}`} card={card} />
            ))}
          </div>
          <ListPagination
            page={catalog.page}
            pageSize={catalog.pageSize}
            total={catalog.total}
            onPageChange={catalog.setPage}
          />
        </>
      )}
    </section>
  );
}
