import { usePromise } from '../use-promise';

import { DansshipAPI, type GiftDeliverySettings } from '@core/api';

/** Send hour used until the settings load; the API's default (ADR-074). */
const DEFAULT_SEND_HOUR = 7;

/** The gift send date range the checkout offers (today … max) and the Bogotá send hour. */
export const useGiftDeliverySettings = (enabled = true) => {
  const { response, isLoading } = usePromise(() => DansshipAPI.gifts.getDeliverySettings(), enabled);
  const settings: GiftDeliverySettings | null = response?.ok ? response.data : null;

  return { settings, sendHour: settings?.send_hour ?? DEFAULT_SEND_HOUR, isLoading };
};
