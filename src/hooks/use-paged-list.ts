import { useState } from 'react';

import { usePromise } from './use-promise';

import type { OffsetPage, OffsetPageParams } from '@core/api';

export const DEFAULT_PAGE_SIZE = 20;

interface PageResult<Item> {
  ok?: boolean;
  data: OffsetPage<Item> | null;
}

/**
 * One offset-paginated list: keeps the current page and fetches it. The API orders and paginates,
 * so the screen never loads every item. Pair it with `ListPagination`. `deps` are the filters: a
 * change reads again, and the caller goes back to page 1.
 */
export const usePagedList = <Item>(
  fetchPage: (params: OffsetPageParams) => Promise<PageResult<Item>>,
  pageSize: number = DEFAULT_PAGE_SIZE,
  deps: ReadonlyArray<unknown> = [],
) => {
  const [page, setPage] = useState(1);
  const { response, isLoading, reFetch } = usePromise(
    () => fetchPage({ limit: pageSize, offset: (page - 1) * pageSize }),
    true,
    [page, pageSize, ...deps],
  );

  return {
    items: response?.data?.items ?? [],
    total: response?.data?.total ?? 0,
    page,
    pageSize,
    setPage,
    isLoading: isLoading || response === null,
    hasError: response?.ok === false,
    reload: reFetch,
  };
};
