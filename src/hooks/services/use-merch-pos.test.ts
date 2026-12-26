import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useMerchPos } from './use-merch-pos';

import {
  DANSSHIP_ERROR_CODE,
  DansshipAPI,
  DansshipAPIError,
  DansshipTransportError,
  PaymentMethod,
  type Product,
} from '@core/api';
import '@core/i18n';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('sonner', () => ({ toast }));

const product = { id: 'top', name: 'Top', price: 50000, stock: 5 } as Product;
const quoteOf = (unitPrice: number, quantity: number, total: number) =>
  ({
    ok: true,
    data: {
      items: [{ product_id: 'top', quantity, unit_price: unitPrice, line_total: total }],
      total_amount: total,
    },
  }) as never;
const apiError = (code: DANSSHIP_ERROR_CODE, status: number) =>
  ({ ok: false, error: new DansshipAPIError({ error_code: code, message: code } as never, status, code) }) as never;

describe('useMerchPos', () => {
  beforeEach(() => {
    vi.spyOn(DansshipAPI.merchAdmin, 'quoteOrder').mockResolvedValue(quoteOf(50000, 1, 50000));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.values(toast).forEach(mock => mock.mockReset());
  });

  const withCart = async () => {
    const view = renderHook(() => useMerchPos());

    act(() => {
      view.result.current.addToCart(product);
      view.result.current.setCustomer({ id: 'customer', email: 'c@example.com' });
    });
    await waitFor(() => expect(view.result.current.quote).not.toBeNull());

    return view;
  };

  it('takes the total from the API, even when it differs from the listed price', async () => {
    vi.mocked(DansshipAPI.merchAdmin.quoteOrder).mockResolvedValue(quoteOf(60000, 1, 60000));
    const { result } = await withCart();

    expect(result.current.quote?.total_amount).toBe(60000);
  });

  it('ignores the answer of an older cart', async () => {
    let answerFirst: (value: never) => void = () => undefined;

    vi.mocked(DansshipAPI.merchAdmin.quoteOrder)
      .mockReturnValueOnce(
        new Promise(resolve => {
          answerFirst = resolve;
        }) as never,
      )
      .mockResolvedValueOnce(quoteOf(50000, 2, 100000));
    const { result } = renderHook(() => useMerchPos());

    act(() => result.current.addToCart(product));
    act(() => result.current.addToCart(product));
    await waitFor(() => expect(result.current.quote?.total_amount).toBe(100000));
    await act(async () => answerFirst(quoteOf(50000, 1, 50000)));

    expect(result.current.quote?.total_amount).toBe(100000);
  });

  it('sends the total the seller saw', async () => {
    const createOrder = vi
      .spyOn(DansshipAPI.merchAdmin, 'createOrder')
      .mockResolvedValue({ ok: true, data: { id: 'order' } } as never);
    const { result } = await withCart();

    await act(async () => expect(await result.current.submitOrder()).toBe(true));

    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({ expected_total: 50000 }));
  });

  it('keeps the cart and quotes again when the total changed', async () => {
    vi.spyOn(DansshipAPI.merchAdmin, 'createOrder').mockResolvedValue(
      apiError(DANSSHIP_ERROR_CODE.MERCH_TOTAL_CHANGED, 409),
    );
    const { result } = await withCart();

    vi.mocked(DansshipAPI.merchAdmin.quoteOrder).mockResolvedValue(quoteOf(60000, 1, 60000));
    await act(async () => expect(await result.current.submitOrder()).toBe(false));

    await waitFor(() => expect(result.current.quote?.total_amount).toBe(60000));
    expect(result.current.cart).toHaveLength(1);
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Un precio cambió'));
  });

  it('keeps the cart and quotes again when the API refuses the sale', async () => {
    vi.spyOn(DansshipAPI.merchAdmin, 'createOrder').mockResolvedValue(
      apiError(DANSSHIP_ERROR_CODE.INSUFFICIENT_STOCK, 400),
    );
    const { result } = await withCart();

    vi.mocked(DansshipAPI.merchAdmin.quoteOrder).mockResolvedValue(
      apiError(DANSSHIP_ERROR_CODE.INSUFFICIENT_STOCK, 400),
    );
    await act(async () => expect(await result.current.submitOrder()).toBe(false));

    await waitFor(() => expect(result.current.quoteErrorKey).toBe('merch:errors.insufficientStock'));
    expect(result.current.cart).toHaveLength(1);
  });

  const noAnswer = {
    ok: false,
    status: 0,
    error: new DansshipTransportError('timeout', 'POST', '/admin/merch/orders', null),
  } as never;
  const serverFailure = {
    ok: false,
    status: 504,
    error: new DansshipAPIError({ message: 'Timeout' } as never, 504, 'Timeout'),
  } as never;
  const sold = { ok: true, status: 201, data: { id: 'order' } } as never;
  const spyOnSales = () => {
    const spy = vi.spyOn(DansshipAPI.merchAdmin, 'createOrder');

    return { spy, keys: () => spy.mock.calls.map(([payload]) => payload.idempotency_key) };
  };

  it.each([
    ['no answer', noAnswer],
    ['a server failure', serverFailure],
  ])('sends the same sale again with its key after %s', async (_, failure) => {
    const { spy, keys } = spyOnSales();

    spy.mockResolvedValueOnce(failure).mockResolvedValueOnce(sold);
    const { result } = await withCart();

    await act(async () => expect(await result.current.submitOrder()).toBe(false));
    expect(result.current.quoteErrorKey).toBe('merch:errors.orderUnconfirmed');
    expect(result.current.quote?.total_amount).toBe(50000);
    await act(async () => expect(await result.current.submitOrder()).toBe(true));

    expect(keys()[0]).toBeTruthy();
    expect(keys()[1]).toBe(keys()[0]);
  });

  it('keeps the key when the sale is changed and then put back', async () => {
    const { spy, keys } = spyOnSales();

    spy.mockResolvedValueOnce(noAnswer).mockResolvedValueOnce(sold);
    const { result } = await withCart();

    await act(async () => void (await result.current.submitOrder()));
    act(() => result.current.setPaymentMethod(PaymentMethod.CARD));
    expect(result.current.quoteErrorKey).toBe('merch:errors.previousOrderUnconfirmed');
    act(() => {
      result.current.setPaymentMethod(PaymentMethod.TRANSFER);
      result.current.setCustomer({ id: 'customer', email: 'c@example.com' });
      result.current.updateQuantity('top', 2);
    });
    act(() => result.current.updateQuantity('top', 1));
    await waitFor(() => expect(result.current.quote).not.toBeNull());
    expect(result.current.quoteErrorKey).toBe('merch:errors.orderUnconfirmed');
    await act(async () => expect(await result.current.submitOrder()).toBe(true));

    expect(keys()[1]).toBe(keys()[0]);
  });

  it('starts over with an empty cart', async () => {
    const { spy, keys } = spyOnSales();

    spy.mockResolvedValueOnce(noAnswer).mockResolvedValueOnce(sold);
    const { result } = await withCart();

    await act(async () => void (await result.current.submitOrder()));
    act(() => result.current.clearCart());
    expect(result.current.quoteErrorKey).toBeNull();
    act(() => result.current.addToCart(product));
    await waitFor(() => expect(result.current.quote).not.toBeNull());
    await act(async () => expect(await result.current.submitOrder()).toBe(true));

    expect(keys()[1]).not.toBe(keys()[0]);
  });

  it('uses another key when the sale changes, and for the next sale', async () => {
    const { spy, keys } = spyOnSales();

    spy.mockResolvedValueOnce(noAnswer).mockResolvedValue(sold);
    const { result } = await withCart();

    await act(async () => void (await result.current.submitOrder()));
    act(() => result.current.updateQuantity('top', 2));
    await waitFor(() => expect(result.current.quote).not.toBeNull());
    await act(async () => expect(await result.current.submitOrder()).toBe(true));
    act(() => result.current.addToCart(product));
    await waitFor(() => expect(result.current.quote).not.toBeNull());
    await act(async () => expect(await result.current.submitOrder()).toBe(true));

    expect(new Set(keys()).size).toBe(3);
  });

  it('shows no total and sells nothing when the quote fails, until it is retried', async () => {
    vi.mocked(DansshipAPI.merchAdmin.quoteOrder).mockResolvedValueOnce(
      apiError(DANSSHIP_ERROR_CODE.INSUFFICIENT_STOCK, 400),
    );
    const createOrder = vi.spyOn(DansshipAPI.merchAdmin, 'createOrder');
    const { result } = renderHook(() => useMerchPos());

    act(() => {
      result.current.addToCart(product);
      result.current.setCustomer({ id: 'customer', email: 'c@example.com' });
    });
    await waitFor(() => expect(result.current.quoteErrorKey).toBe('merch:errors.insufficientStock'));
    await act(async () => expect(await result.current.submitOrder()).toBe(false));
    expect(createOrder).not.toHaveBeenCalled();

    act(() => result.current.retryQuote());
    await waitFor(() => expect(result.current.quote?.total_amount).toBe(50000));
  });
});
