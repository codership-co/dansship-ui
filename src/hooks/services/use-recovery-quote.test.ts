import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useRecoveryQuote } from './use-class-recovery';

import { DansshipAPI, type RecoverySelection } from '@core/api';

const pick = (...booking_ids: Array<string>): RecoverySelection => ({ booking_ids, unused_credits: [] });
const answer = (total_amount: number) => ({ ok: true, data: { total_amount } }) as never;

describe('useRecoveryQuote', () => {
  afterEach(() => vi.restoreAllMocks());

  it('asks nothing without a selection', async () => {
    const preview = vi.spyOn(DansshipAPI.classRecovery, 'preview');
    const { result } = renderHook(() => useRecoveryQuote(pick()));

    await new Promise(resolve => {
      setTimeout(resolve, 300);
    });
    expect(result.current).toBeNull();
    expect(preview).not.toHaveBeenCalled();
  });

  it('drops the amount as soon as the selection changes and ignores the older answer', async () => {
    let answerFirst: (value: never) => void = () => undefined;

    vi.spyOn(DansshipAPI.classRecovery, 'preview')
      .mockReturnValueOnce(
        new Promise(resolve => {
          answerFirst = resolve;
        }) as never,
      )
      .mockResolvedValueOnce(answer(24000));
    const { result, rerender } = renderHook(({ selection }) => useRecoveryQuote(selection), {
      initialProps: { selection: pick('a') },
    });

    await waitFor(() => expect(DansshipAPI.classRecovery.preview).toHaveBeenCalledTimes(1));
    rerender({ selection: pick('a', 'b') });
    await act(async () => answerFirst(answer(12000)));
    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current?.total_amount).toBe(24000));

    rerender({ selection: pick('b') });
    expect(result.current).toBeNull();
  });
});
