import { describe, expect, it } from 'vitest';

import { asksGuestBuyer, guestBuyerErrors, guestBuyerOf, isFreeForGuests } from './guest-buyer';
import { landingType } from './participation.fixtures';
import { initialSignupValues } from './signup-form-values';
import { emptyTicket } from './tickets';

const t = (key: string) => key;
const base = initialSignupValues([], null, [], false, []);

describe('guest buyer', () => {
  it('asks "¿Quién asiste?" for every option except tickets', () => {
    expect(asksGuestBuyer('single')).toBe(true);
    expect(asksGuestBuyer('group')).toBe(true);
    expect(asksGuestBuyer('multi_ticket')).toBe(false);
    expect(asksGuestBuyer('')).toBe(false);
  });

  it('takes the typed name and email outside tickets', () => {
    expect(
      guestBuyerOf({ ...base, registration_option: 'single' }, { full_name: ' Sofía ', email: ' s@x.com ' }),
    ).toEqual({ full_name: 'Sofía', email: 's@x.com' });
  });

  it('with tickets, the first adult buys; without her own email, the shared inbox', () => {
    const tickets = [
      { ...emptyTicket(), full_name: 'Tomás', is_minor: true, attach_to_index: 1 },
      { ...emptyTicket(), full_name: 'Laura', email: '' },
      { ...emptyTicket(), full_name: 'Andrés', email: 'casa@x.com' },
    ];
    const draft = { full_name: '', email: '' };

    expect(guestBuyerOf({ ...base, registration_option: 'multi_ticket', tickets, inbox_index: 2 }, draft)).toEqual({
      full_name: 'Laura',
      email: 'casa@x.com',
    });
    expect(
      guestBuyerOf(
        {
          ...base,
          registration_option: 'multi_ticket',
          tickets: [{ ...tickets[1], email: 'laura@x.com' }, tickets[2]],
          inbox_index: 1,
        },
        draft,
      ),
    ).toEqual({ full_name: 'Laura', email: 'laura@x.com' });
  });

  it('requires a name and a valid email', () => {
    expect(guestBuyerErrors({ full_name: '', email: 'nope' }, t)).toEqual({
      full_name: 'eventos:guest.nameRequired',
      email: 'eventos:guest.emailInvalid',
    });
    expect(guestBuyerErrors({ full_name: 'Sofía', email: 's@x.com' }, t)).toEqual({});
  });

  it('knows a free type, where the terms are accepted in the form', () => {
    expect(isFreeForGuests(landingType({ fees: [] }))).toBe(true);
    expect(isFreeForGuests(landingType({ fees: [{ label: 'Público', price: '0' }] }))).toBe(true);
    expect(isFreeForGuests(landingType({ fees: [{ label: 'Público', price: '50000' }] }))).toBe(false);
    expect(isFreeForGuests(landingType({ pricing_model: 'package', fees: [] }))).toBe(false);
    expect(isFreeForGuests(undefined)).toBe(false);
  });
});
