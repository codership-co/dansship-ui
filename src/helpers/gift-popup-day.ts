/**
 * The last day the unclaimed gift pop-up was shown on this device (ADR-074): once a day while the
 * session stays open. Signing out clears localStorage, so it shows again on the next sign-in.
 */
const GIFT_POPUP_DAY_KEY = 'gift_popup_shown';

export const markGiftPopupShown = (userId: string, day: string) => {
  localStorage.setItem(GIFT_POPUP_DAY_KEY, `${userId}:${day}`);
};

/** `YYYY-MM-DD`, or null when it was never shown to this person on this device. */
export const lastGiftPopupDay = (userId: string): string | null => {
  const [storedUserId, day] = localStorage.getItem(GIFT_POPUP_DAY_KEY)?.split(':') ?? [];

  return storedUserId === userId && day ? day : null;
};
