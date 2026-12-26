import type { TicketInputPayload } from '@core/api';
import type { Translate } from '@core/translate.types';

/** One ticket being filled in ("Varias entradas por compra"). */
export interface TicketDraft {
  full_name: string;
  email: string;
  is_minor: boolean;
  attach_to_index: number | null;
  family_minor_user_id: string | null;
}

export function emptyTicket(): TicketDraft {
  return { full_name: '', email: '', is_minor: false, attach_to_index: null, family_minor_user_id: null };
}

/**
 * The adult entry whose email receives every entry (ADR-064, addendum 2026-12-09), or null. It only
 * counts with two or more adults: a single adult already gets her own entry.
 */
export function activeInbox(tickets: Array<TicketDraft>, inboxIndex: number | null): number | null {
  if (inboxIndex === null || tickets[inboxIndex]?.is_minor !== false) return null;

  return tickets.filter(ticket => !ticket.is_minor).length >= 2 ? inboxIndex : null;
}

/** The shared inbox's email, or null when every entry goes to its own email. */
export function inboxEmail(tickets: Array<TicketDraft>, inboxIndex: number | null): string | null {
  const index = activeInbox(tickets, inboxIndex);

  return index === null ? null : tickets[index].email.trim();
}

/** Client checks before asking the server; the server stays the source of truth. Returns errors by ticket. */
export function validateTickets(
  tickets: Array<TicketDraft>,
  perAdultMax: number | null,
  t: Translate,
  options?: { inboxIndex?: number | null },
): Record<number, string> {
  const inbox = activeInbox(tickets, options?.inboxIndex ?? null);
  const errors: Record<number, string> = {};
  const emails = new Map<string, number>();
  const minorsByAdult = new Map<number, number>();

  tickets.forEach((ticket, index) => {
    if (!ticket.full_name.trim()) {
      errors[index] = t('eventos:tickets.nameRequired');

      return;
    }

    if (ticket.is_minor) {
      const target = ticket.attach_to_index;

      if (target === null || tickets[target]?.is_minor !== false) {
        errors[index] = t('eventos:tickets.attachRequired');

        return;
      }

      const count = (minorsByAdult.get(target) ?? 0) + 1;

      minorsByAdult.set(target, count);

      if (perAdultMax !== null && count > perAdultMax) {
        errors[index] = t('errors:codes.EVENT_TICKET_MINORS_LIMIT');
      }

      return;
    }

    const email = ticket.email.trim().toLowerCase();

    if (!email) {
      // With a shared inbox, the other entries may go without an email (their link arrives there).
      if (inbox === null || inbox === index) errors[index] = t('eventos:participation.form.emailInvalid');

      return;
    }

    if (!email.includes('@')) {
      errors[index] = t('eventos:participation.form.emailInvalid');
    } else if (emails.has(email)) {
      errors[index] = t('eventos:tickets.emailTaken');
    } else {
      emails.set(email, index);
    }
  });

  if (tickets.length > 0 && tickets.every(ticket => ticket.is_minor)) {
    errors[0] = t('errors:codes.EVENT_TICKET_MINORS_ONLY');
  }

  return errors;
}

/** An adult entry carries its email when it has one: its link goes there, even with a shared inbox. */
export function ticketPayload(tickets: Array<TicketDraft>): Array<TicketInputPayload> {
  return tickets.map(ticket =>
    ticket.is_minor
      ? {
          full_name: ticket.full_name.trim(),
          is_minor: true,
          attach_to_index: ticket.attach_to_index,
          family_minor_user_id: ticket.family_minor_user_id,
        }
      : {
          full_name: ticket.full_name.trim(),
          is_minor: false,
          ...(ticket.email.trim() ? { email: ticket.email.trim() } : {}),
        },
  );
}
