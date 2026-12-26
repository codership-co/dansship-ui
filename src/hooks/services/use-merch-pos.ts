import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { useCallablePromise } from '../use-callable-promise';

import {
  CartItem,
  CreateOrderPayload,
  CustomerSearchUser,
  DANSSHIP_ERROR_CODE,
  DansshipAPI,
  DansshipAPIError,
  Order,
  OrderQuote,
  PaymentMethod,
  PaymentProofContentType,
  PaymentProofContentTypesList,
  Product,
} from '@core/api';

const hasErrorCode = (error: unknown, code: DANSSHIP_ERROR_CODE) =>
  error instanceof DansshipAPIError && error.body?.error_code === code;

/** No answer, or a server failure: the sale may exist. */
const isUnconfirmed = (status: number) => status === 0 || status >= 500;

export const useMerchPos = () => {
  const { t } = useTranslation();
  const [cart, setCart] = useState<Array<CartItem>>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerSearchUser | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethod>(PaymentMethod.TRANSFER);
  const [latestCreatedOrder, setLatestCreatedOrder] = useState<Order | null>(null);

  const [quote, setQuote] = useState<OrderQuote | null>(null);
  const [quoteErrorKey, setQuoteErrorKey] = useState<string | null>(null);
  const [quoteAttempt, setQuoteAttempt] = useState(0);

  const items = useMemo(() => cart.map(item => ({ product_id: item.product.id, quantity: item.quantity })), [cart]);

  // Every amount comes from the API: without a quote for this exact cart there is no total and no sale.
  useEffect(() => {
    let isCurrent = true;

    setQuote(null);
    setQuoteErrorKey(null);

    if (items.length === 0) return;

    void DansshipAPI.merchAdmin.quoteOrder(items).then(result => {
      if (!isCurrent) return;

      if (result.ok) {
        setQuote(result.data);
      } else {
        setQuoteErrorKey(
          hasErrorCode(result.error, DANSSHIP_ERROR_CODE.INSUFFICIENT_STOCK)
            ? 'merch:errors.insufficientStock'
            : 'merch:errors.quoteFailed',
        );
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [items, quoteAttempt]);

  // What makes two submits the same sale.
  const saleContent = JSON.stringify([selectedCustomer?.id, selectedPaymentMethod, items]);
  /*
   * A sale sent without an answer. The same content, even after changing it and back, is sent again with its key:
   * if it was saved, that order comes back. An empty cart starts over.
   */
  const [unconfirmedSale, setUnconfirmedSale] = useState<{ content: string; key: string } | null>(null);

  useEffect(() => {
    if (items.length === 0) setUnconfirmedSale(null);
  }, [items]);

  const unconfirmedNoticeKey =
    unconfirmedSale &&
    (unconfirmedSale.content === saleContent
      ? 'merch:errors.orderUnconfirmed'
      : 'merch:errors.previousOrderUnconfirmed');

  const retryQuote = () => setQuoteAttempt(attempt => attempt + 1);

  const addToCart = (product: Product, quantity = 1) => {
    if (quantity <= 0) return;

    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);

      if (!existing) {
        return [...prev, { product, quantity }];
      }

      return prev.map(item => {
        if (item.product.id !== product.id) return item;

        const nextQuantity = Math.min(item.quantity + quantity, Math.max(0, product.stock));

        return { ...item, quantity: nextQuantity };
      });
    });
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);

      return;
    }

    setCart(prev =>
      prev.map(item => {
        if (item.product.id !== productId) return item;

        const nextQuantity = Math.min(quantity, Math.max(0, item.product.stock));

        return { ...item, quantity: nextQuantity };
      }),
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  const clearLatestCreatedOrder = () => {
    setLatestCreatedOrder(null);
  };

  const { call: createOrderPromise, isLoading: isCreatingOrder } = useCallablePromise((payload: CreateOrderPayload) =>
    DansshipAPI.merchAdmin.createOrder(payload),
  );

  const createOrder = useCallback(
    async (payload: CreateOrderPayload, content: string) => {
      const { data, ok, error, status } = await createOrderPromise(payload);

      if (ok) {
        setLatestCreatedOrder(data);
        setCart([]);

        return data;
      }

      if (isUnconfirmed(status)) {
        setUnconfirmedSale({ content, key: payload.idempotency_key });

        return;
      }

      // The API refused the sale. A new quote shows the total, or the reason, before trying again.
      toast.error(
        t(
          hasErrorCode(error, DANSSHIP_ERROR_CODE.MERCH_TOTAL_CHANGED)
            ? 'merch:errors.totalChanged'
            : 'merch:errors.orderCreateFailed',
        ),
      );
      setQuoteAttempt(attempt => attempt + 1);
    },
    [createOrderPromise, t],
  );

  const uploadProofForOrder = async (order: Order, proofFile: File, proofUploadMode: 'owner' | 'admin') => {
    const intentId = order.payment_intent?.id ?? order.payment_intent_id;

    if (!intentId) return;

    try {
      const updatedIntent =
        proofUploadMode === 'admin'
          ? await DansshipAPI.paymentsAdmin.uploadAdminProof(intentId, proofFile)
          : await DansshipAPI.payments.uploadProof(intentId, proofFile);

      if (!updatedIntent) {
        return;
      }

      setLatestCreatedOrder(prev => {
        if (!prev || prev.id !== order.id) return prev;

        return {
          ...prev,
          payment_intent: {
            ...(prev.payment_intent ?? {
              id: updatedIntent.id,
              status: updatedIntent.status,
              payment_method_type: updatedIntent.payment_method_type,
            }),
            id: updatedIntent.id,
            status: updatedIntent.status,
            payment_method_type: updatedIntent.payment_method_type,
            proof_url: updatedIntent.proof_url,
          },
        };
      });
    } catch {
      return;
    }

    toast.success(
      t('merch:purchaseApproved', {
        defaultValue: 'Purchase approved',
      }),
    );
  };

  const submitOrder = async (
    proofFile?: File | null,
    proofUploadMode: 'owner' | 'admin' = 'admin',
  ): Promise<boolean> => {
    if (!selectedCustomer) {
      toast.error(t('merch:errors.customerRequired'));

      return false;
    }

    if (cart.length === 0) {
      toast.error(t('merch:errors.emptyCart'));

      return false;
    }

    if (!quote) return false;

    const payload: CreateOrderPayload = {
      customer_id: selectedCustomer.id,
      items,
      payment_method_type: selectedPaymentMethod,
      expected_total: quote.total_amount,
      idempotency_key: unconfirmedSale?.content === saleContent ? unconfirmedSale.key : crypto.randomUUID(),
    };

    const createdOrder = await createOrder(payload, saleContent);

    if (!createdOrder) return false;

    if (!proofFile) return true;

    if (!PaymentProofContentTypesList.includes(proofFile.type as PaymentProofContentType)) {
      toast.error(t('payments:proofInvalidTypeDesc'));

      return false;
    }

    try {
      await uploadProofForOrder(createdOrder, proofFile, proofUploadMode);
    } catch {
      toast.error(t('payments:proofUploadFailedDesc'));

      return false;
    }

    return true;
  };

  return {
    cart,
    selectedCustomer,
    selectedPaymentMethod,
    quote,
    quoteErrorKey: quoteErrorKey ?? unconfirmedNoticeKey,
    retryQuote,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    setCustomer: setSelectedCustomer,
    setPaymentMethod: setSelectedPaymentMethod,
    submitOrder,
    isSubmitting: isCreatingOrder,
    latestCreatedOrder,
    clearLatestCreatedOrder,
  };
};
