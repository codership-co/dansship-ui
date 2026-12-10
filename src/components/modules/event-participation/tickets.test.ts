import { describe, expect, it } from 'vitest';

import { activeInbox, emptyTicket, inboxEmail, ticketPayload, validateTickets } from './tickets';

const t = (key: string) => key;

describe('validateTickets', () => {
  it('refuses repeated emails, loose minors, too many minors and only minors', () => {
    const adult = (email: string) => ({ ...emptyTicket(), full_name: 'A', email });
    const minor = (attach: number | null) => ({
      ...emptyTicket(),
      full_name: 'N',
      is_minor: true,
      attach_to_index: attach,
    });

    expect(validateTickets([adult('a@x.com'), adult('A@x.com')], 3, t)).toEqual({ 1: 'eventos:tickets.emailTaken' });
    expect(validateTickets([adult('a@x.com'), minor(null)], 3, t)).toEqual({ 1: 'eventos:tickets.attachRequired' });
    expect(validateTickets([adult('a@x.com'), minor(0), minor(0)], 1, t)).toEqual({
      2: 'errors:codes.EVENT_TICKET_MINORS_LIMIT',
    });
    expect(validateTickets([minor(null)], 3, t)[0]).toBe('errors:codes.EVENT_TICKET_MINORS_ONLY');
    expect(validateTickets([adult('a@x.com'), minor(0)], 3, t)).toEqual({});
  });

  it('lets the other adults omit their email when one entry receives them all', () => {
    const inbox = { ...emptyTicket(), full_name: 'Laura', email: 'casa@x.com' };
    const named = { ...emptyTicket(), full_name: 'Andrés', email: '' };

    expect(validateTickets([inbox, named], 3, t, { inboxIndex: 0 })).toEqual({});
    expect(validateTickets([inbox, named], 3, t)).toEqual({ 1: 'eventos:participation.form.emailInvalid' });
    // The inbox entry itself needs its email.
    expect(validateTickets([{ ...inbox, email: '' }, named], 3, t, { inboxIndex: 0 })).toEqual({
      0: 'eventos:participation.form.emailInvalid',
    });
    expect(validateTickets([inbox, { ...named, email: 'Casa@x.com' }], 3, t, { inboxIndex: 0 })).toEqual({
      1: 'eventos:tickets.emailTaken',
    });
    // An entry with its own email keeps it: its link goes there.
    expect(ticketPayload([inbox, named])).toEqual([
      { full_name: 'Laura', is_minor: false, email: 'casa@x.com' },
      { full_name: 'Andrés', is_minor: false },
    ]);
  });

  it('only counts the inbox with two or more adults', () => {
    const adult = { ...emptyTicket(), full_name: 'Laura', email: 'casa@x.com' };
    const minor = { ...emptyTicket(), full_name: 'Tomás', is_minor: true, attach_to_index: 0 };

    expect(activeInbox([adult, { ...adult, email: '' }], 0)).toBe(0);
    expect(inboxEmail([adult, { ...adult, email: '' }], 0)).toBe('casa@x.com');
    expect(activeInbox([adult, minor], 0)).toBeNull();
    expect(activeInbox([adult, adult], 5)).toBeNull();
    expect(inboxEmail([adult, adult], null)).toBeNull();
  });

  it('sends adults with email and minors attached to an adult', () => {
    expect(
      ticketPayload([
        { ...emptyTicket(), full_name: ' Laura ', email: 'laura@x.com ' },
        { ...emptyTicket(), full_name: 'Sofía', is_minor: true, attach_to_index: 0 },
      ]),
    ).toEqual([
      { full_name: 'Laura', is_minor: false, email: 'laura@x.com' },
      { full_name: 'Sofía', is_minor: true, attach_to_index: 0, family_minor_user_id: null },
    ]);
  });
});
