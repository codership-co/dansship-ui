import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useFigures } from './use-figures';

import { DansshipAPI, type Figure, type GetFiguresParams } from '@core/api';

vi.mock('@contexts', () => ({ useAuth: () => ({ isAuthenticated: true }) }));

const getFigures = vi.spyOn(DansshipAPI.figures, 'getFigures');

const page = (ids: Array<number>, total = ids.length) =>
  ({ ok: true, data: { figures: ids.map(id => ({ id }) as Figure), total } }) as Awaited<
    ReturnType<typeof DansshipAPI.figures.getFigures>
  >;

const range = (from: number, count: number) => Array.from({ length: count }, (_, index) => from + index);

const lastRequest = () => getFigures.mock.lastCall?.[0] as GetFiguresParams;

describe('useFigures', () => {
  beforeEach(() => {
    getFigures.mockReset();
  });

  it('asks for the first page again when a filter or the order changes', async () => {
    getFigures.mockResolvedValueOnce(page([1, 2]));
    const { result } = renderHook(() => useFigures());
    await waitFor(() => expect(result.current.figures).toHaveLength(2));

    getFigures.mockResolvedValueOnce(page([3]));
    act(() => result.current.setFilters(previous => ({ ...previous, difficulty: 'basic', type: 'spins' })));
    await waitFor(() => expect(result.current.figures.map(figure => figure.id)).toEqual([3]));
    expect(lastRequest()).toMatchObject({ difficulty: 'basic', type: 'spins', offset: 0 });

    getFigures.mockResolvedValueOnce(page([4]));
    act(() => result.current.setFilters(previous => ({ ...previous, sortBy: 'difficulty' })));
    await waitFor(() => expect(result.current.figures.map(figure => figure.id)).toEqual([4]));
    expect(lastRequest()).toMatchObject({ sortBy: 'difficulty', offset: 0 });
  });

  it('searches once after typing stops', async () => {
    getFigures.mockResolvedValue(page([1]));
    const { result } = renderHook(() => useFigures());
    await waitFor(() => expect(getFigures).toHaveBeenCalledTimes(1));

    for (const search of ['g', 'ge', 'gemini ']) {
      act(() => result.current.setFilters(previous => ({ ...previous, search })));
    }

    await waitFor(() => expect(getFigures).toHaveBeenCalledTimes(2));
    expect(lastRequest()).toMatchObject({ search: 'gemini', offset: 0 });
  });

  it('adds the next page once, keeping the filters', async () => {
    getFigures.mockResolvedValueOnce(page(range(1, 20), 25));
    const { result } = renderHook(() => useFigures());
    await waitFor(() => expect(result.current.hasMore).toBe(true));

    getFigures.mockResolvedValueOnce(page(range(21, 5), 25));
    await act(async () => {
      await Promise.all([result.current.loadNextPage(), result.current.loadNextPage()]);
    });

    expect(getFigures).toHaveBeenCalledTimes(2);
    expect(lastRequest()).toMatchObject({ sortBy: 'name', offset: 20 });
    expect(result.current.figures).toHaveLength(25);
    expect(result.current.hasMore).toBe(false);
  });

  it('ignores a slow answer to an earlier filter', async () => {
    let answerFirst: (value: ReturnType<typeof page>) => void = () => {};
    getFigures.mockReturnValueOnce(
      new Promise(resolve => {
        answerFirst = resolve;
      }),
    );
    const { result } = renderHook(() => useFigures());

    getFigures.mockResolvedValueOnce(page([9]));
    act(() => result.current.setFilters(previous => ({ ...previous, difficulty: 'advance' })));
    await waitFor(() => expect(result.current.figures.map(figure => figure.id)).toEqual([9]));

    await act(async () => answerFirst(page([1, 2, 3])));
    expect(result.current.figures.map(figure => figure.id)).toEqual([9]);
  });

  it('tells an empty library from a filter without results', async () => {
    getFigures.mockResolvedValueOnce(page([]));
    const empty = renderHook(() => useFigures());
    expect(empty.result.current.isLibraryEmpty).toBeUndefined();
    await waitFor(() => expect(empty.result.current.isLibraryEmpty).toBe(true));
    empty.unmount();

    getFigures.mockResolvedValueOnce(page([1]));
    const { result } = renderHook(() => useFigures());
    await waitFor(() => expect(result.current.isLibraryEmpty).toBe(false));

    getFigures.mockResolvedValueOnce(page([]));
    act(() => result.current.setFilters(previous => ({ ...previous, difficulty: 'advance' })));
    await waitFor(() => expect(result.current.total).toBe(0));
    expect(result.current.isLibraryEmpty).toBe(false);
  });

  it('does not call the library empty when the list fails to load', async () => {
    getFigures.mockResolvedValueOnce({ ok: false, data: null } as unknown as ReturnType<typeof page>);
    const { result } = renderHook(() => useFigures());

    await waitFor(() => expect(result.current.isLibraryEmpty).toBe(false));
  });
});
