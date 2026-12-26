import { SpinnerLoader } from '@components/loaders';
import {
  FigureCatalogMobileFilters,
  FigureCatalogResults,
  FigureCatalogSidebarFilters,
  FigureLibraryEmpty,
  FiguresHeader,
} from '@components/modules';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { PageURLS } from '@core/constants';
import { useFigures } from '@hooks';

const PAGE_CLASS_NAME = 'min-h-dvh mx-auto w-full max-w-7xl px-4 pb-8 pt-24 sm:px-6 sm:pt-28 lg:px-8 lg:pb-12';

function FiguresPage() {
  const { filters, setFilters, figures, isLoading, hasMore, total, isLibraryEmpty, loadNextPage } = useFigures();

  if (isLibraryEmpty !== false) {
    return (
      <main className={PAGE_CLASS_NAME}>
        <FiguresHeader />
        {isLibraryEmpty ? <FigureLibraryEmpty /> : <SpinnerLoader />}
      </main>
    );
  }

  return (
    <main className={PAGE_CLASS_NAME}>
      <FiguresHeader />
      <FigureCatalogMobileFilters filters={filters} setFilters={setFilters} />
      <section className='flex flex-col gap-6 lg:flex-row lg:gap-10'>
        <FigureCatalogSidebarFilters filters={filters} setFilters={setFilters} />
        <FigureCatalogResults
          filters={filters}
          setFilters={setFilters}
          figures={figures}
          isLoading={isLoading}
          hasMore={hasMore}
          total={total || figures.length}
          loadNextPage={loadNextPage}
        />
      </section>
    </main>
  );
}

export const SecureFiguresPage = SecurityGuard(FiguresPage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled, FEATURE_FLAG.isFiguresPageEnabled],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
