import { inboxEmail } from './tickets';

import type { SignupFormValues } from './signup-form-values';
import type { GuestBuyer, LandingParticipantType } from '@core/api';

/** What the "¿Quién asiste?" card holds while a guest types (ADR-062, addendum 2026-12-09). */
export interface GuestBuyerDraft {
  full_name: string;
  email: string;
}

export const EMPTY_GUEST_BUYER: GuestBuyerDraft = { full_name: '', email: '' };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Tickets name their own buyer (the first adult entry); every other option asks "¿Quién asiste?". */
export function asksGuestBuyer(option: SignupFormValues['registration_option']): boolean {
  return Boolean(option) && option !== 'multi_ticket';
}

/**
 * Who buys without a session. With tickets, the first adult entry buys; its email is its own or, without
 * one, the shared inbox. Otherwise, what the "¿Quién asiste?" card holds.
 */
export function guestBuyerOf(values: SignupFormValues, draft: GuestBuyerDraft): GuestBuyer {
  if (values.registration_option === 'multi_ticket') {
    const first = values.tickets.find(ticket => !ticket.is_minor);

    return {
      full_name: first?.full_name.trim() ?? '',
      email: first?.email.trim() || inboxEmail(values.tickets, values.inbox_index) || '',
    };
  }

  return { full_name: draft.full_name.trim(), email: draft.email.trim() };
}

/** Errors of the "¿Quién asiste?" card, by field; empty when it is complete. */
export function guestBuyerErrors(
  draft: GuestBuyerDraft,
  t: (key: string) => string,
): Partial<Record<keyof GuestBuyerDraft, string>> {
  const errors: Partial<Record<keyof GuestBuyerDraft, string>> = {};

  if (!draft.full_name.trim()) errors.full_name = t('eventos:guest.nameRequired');

  if (!EMAIL_PATTERN.test(draft.email.trim())) errors.email = t('eventos:guest.emailInvalid');

  return errors;
}

/** A type that charges nothing: a guest accepts Dansship's terms in the form, as there is no payment step. */
export function isFreeForGuests(type: LandingParticipantType | undefined): boolean {
  return Boolean(type && type.pricing_model === 'per_person' && type.fees.every(fee => Number(fee.price) === 0));
}
