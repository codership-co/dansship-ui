import { matchPath, type Location } from 'react-router';

import { PageURLS } from '@core/constants';
import { getPendingEventoCheckoutIntent, getPendingPlanCheckoutIntent, readProfileResume } from '@helpers';

/** Screens where the gift pop-up would interrupt: the gift itself, a payment, a signup form or the account setup. */
const QUIET_PATHS = [
  '/auth/*',
  PageURLS.gifts.claim,
  PageURLS.profile.gifts,
  PageURLS.profile.recoverClasses,
  PageURLS.profile.signupEdit(':id'),
  PageURLS.paymentsResult,
  PageURLS.studioRentalResult,
  PageURLS.guestPaymentResult,
  PageURLS.eventoSignupForm(':slug', ':typeId'),
];

/** Query param of `PageURLS.eventoRepay`: the event page opens its checkout right away. */
const REPAY_PARAM = 'repagar';

export function isGiftPopupQuiet({
  pathname,
  search,
  state,
}: Pick<Location<unknown>, 'pathname' | 'search' | 'state'>): boolean {
  return (
    QUIET_PATHS.some(path => matchPath(path, pathname)) ||
    new URLSearchParams(search).has(REPAY_PARAM) ||
    Boolean(readProfileResume(state, 'plan')) ||
    Boolean(getPendingPlanCheckoutIntent() || getPendingEventoCheckoutIntent())
  );
}
