import { useEffect } from 'react';

/** Goes back to the last page with rows when an action empties the current one. */
export function useLastPage(
  data: { total: number; items: Array<unknown>; page: number } | undefined,
  page: number,
  pageSize: number,
  setPage: (page: number) => void,
) {
  useEffect(() => {
    if (!data || data.page !== page || data.items.length > 0 || data.total === 0) return;

    setPage(Math.ceil(data.total / pageSize));
  }, [data, page, pageSize, setPage]);
}
