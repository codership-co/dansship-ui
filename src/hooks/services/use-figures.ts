import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useCallablePromise } from '..';

import { useAuth } from '@contexts';
import { DansshipAPI, Figure, GetFiguresParams } from '@core/api';

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

export interface BrowseFigureFilters extends Omit<GetFiguresParams, 'limit' | 'offset'> {}

/**
 * Figure catalogue, one page at a time. Changing a filter or the order starts the list again
 * from the first page, and answers to an earlier filter are ignored.
 */
export const useFigures = () => {
  const { isAuthenticated } = useAuth();
  const [filters, setFilters] = useState<BrowseFigureFilters>({
    sortBy: 'name',
  });
  const [search, setSearch] = useState<string | undefined>(undefined);
  const { isLoading, call } = useCallablePromise((payload: GetFiguresParams) =>
    DansshipAPI.figures.getFigures(payload),
  );
  const [figures, setFigures] = useState<Array<Figure>>([]);
  const [total, setTotal] = useState<number | undefined>(undefined);
  /** `undefined` until the first answer. Only a list without filters can tell. */
  const [isLibraryEmpty, setIsLibraryEmpty] = useState<boolean | undefined>(undefined);
  const latestRequestRef = useRef(0);
  const isFetchingRef = useRef(false);

  const { difficulty, type, sortBy, order } = filters;
  const typedSearch = filters.search?.trim() || undefined;
  const query = useMemo(() => ({ difficulty, type, sortBy, order, search }), [difficulty, type, sortBy, order, search]);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(typedSearch), typedSearch ? SEARCH_DEBOUNCE_MS : 0);

    return () => clearTimeout(timer);
  }, [typedSearch]);

  const fetchPage = useCallback(
    async (offset: number) => {
      const request = ++latestRequestRef.current;
      isFetchingRef.current = true;

      try {
        const { data } = await call({ ...query, offset, limit: PAGE_SIZE });

        if (request !== latestRequestRef.current) {
          return;
        }

        const hasFilters = Boolean(query.difficulty || query.type || query.search);
        setIsLibraryEmpty(previous => (data && !hasFilters ? data.total === 0 : (previous ?? false)));

        if (!data) {
          return;
        }

        setTotal(data.total);
        setFigures(previous => (offset === 0 ? data.figures : [...previous, ...data.figures]));
      } finally {
        if (request === latestRequestRef.current) {
          isFetchingRef.current = false;
        }
      }
    },
    [call, query],
  );

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    setFigures([]);
    setTotal(undefined);
    void fetchPage(0);
  }, [fetchPage, isAuthenticated]);

  const hasMore = figures.length < (total ?? 0);

  const loadNextPage = useCallback(async () => {
    if (!hasMore || isFetchingRef.current) {
      return;
    }

    await fetchPage(figures.length);
  }, [fetchPage, figures.length, hasMore]);

  return {
    filters,
    setFilters,
    figures,
    isLoading,
    hasMore,
    total,
    isLibraryEmpty,
    loadNextPage,
  };
};
