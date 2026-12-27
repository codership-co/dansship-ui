import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { type ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { hourToIso } from './rental-schedule';
import { StudioRentalBookingWizard } from './studio-rental-booking-wizard';

import { DansshipAPI, DansshipAPIError, type RentalFreeTimesPayload, type RentalQuotePayload } from '@core/api';
import '@core/i18n';

vi.mock('polpo/components', async importOriginal => ({
  ...(await importOriginal<typeof import('polpo/components')>()),
  ActionModal: ({ isOpen, children }: { isOpen: boolean; children: ReactNode }) => (isOpen ? children : null),
}));

const DAY = '2026-10-13';
const RULES = { rate_hours: 2, min_charged_hours: 2, bulk_min_dates: 4 };
const PRICE = { price: '70000', bulk_price: '65000' };
const ROOM = {
  id: 'nova',
  name: 'Salón Nova',
  capacity: 20,
  description: null,
  image_url: null,
  price: PRICE,
  items: [],
};
const ok = (data: unknown) => ({ ok: true, data, error: null, status: 200 }) as never;

let taken: Array<string> = [];
const quote = vi.fn();
const book = vi.fn();

const quoteFor = (payload: RentalQuotePayload, changes = {}) => ({
  is_community: false,
  is_bulk: false,
  unit_price: '70000',
  dates: payload.dates.map(date => ({ ...date, price: '70000' })),
  total: '70000',
  base_amount: '58823.53',
  tax_amount: '11176.47',
  tax_type_name: 'IVA',
  tax_rate_percentage: '19',
  payment_option: payload.payment_option,
  can_split: true,
  deposit_amount: '35000',
  balance_amount: '35000',
  balance_due_date: '2026-10-12',
  due_now: '70000',
  wallet_amount_applied: '0',
  amount_to_charge: payload.payment_option === 'full' ? '70000' : '35000',
  ...changes,
});

const booking = (changes = {}) => ({
  id: 'rental-1',
  status: 'pending_payment',
  space: { kind: 'room', name: 'Salón Nova', room_id: 'nova', space_group_id: null, items: [] },
  dates: [{ start_time: hourToIso(DAY, 8), end_time: hourToIso(DAY, 10), price: '70000' }],
  total_price: '70000',
  currency: 'COP',
  payment_option: 'full',
  balance_due_date: null,
  payments: [
    {
      id: 'pay-1',
      phase: 'full',
      status: 'pending_manual_review',
      payment_method_type: 'transfer',
      amount: '70000',
      wallet_amount_applied: '0',
      has_proof: false,
      expires_at: '2026-10-12T20:00:00Z',
    },
  ],
  ...changes,
});

function Where() {
  const { pathname, search } = useLocation();

  return <p data-testid='where'>{pathname + search}</p>;
}

const open = (room: object = ROOM) =>
  render(
    <MemoryRouter>
      <Where />
      <StudioRentalBookingWizard space={{ kind: 'room', room } as never} rules={RULES} isOpen onClose={vi.fn()} />
    </MemoryRouter>,
  );

const button = (name: string | RegExp) => screen.getAllByRole('button', { name })[0];
const pickFirstHour = async () => {
  await waitFor(() => expect(button(/Martes 13 de octubre, 8:00 a\.m\./)).toBeTruthy());
  fireEvent.click(button(/Martes 13 de octubre, 8:00 a\.m\./));
};
const enabled = (name: string) =>
  waitFor(() => expect((button(name) as HTMLButtonElement).disabled).toBe(false), { timeout: 3000 });
const goToSummary = async () => {
  await pickFirstHour();
  await enabled('Siguiente');
  fireEvent.click(button('Siguiente'));
  fireEvent.click(screen.getByRole('checkbox'));
};

describe('StudioRentalBookingWizard', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-10-12T15:00:00Z'), toFake: ['Date'] });
    Element.prototype.scrollTo = vi.fn() as never;
    taken = [];
    quote.mockReset().mockImplementation((payload: RentalQuotePayload) => Promise.resolve(ok(quoteFor(payload))));
    book.mockReset().mockResolvedValue(ok(booking()));
    vi.spyOn(DansshipAPI.studioRental, 'getFreeTimes').mockImplementation((payload: RentalFreeTimesPayload) => {
      const days = [];

      for (let day = new Date(`${payload.from_date}T12:00:00Z`); ; day = new Date(day.getTime() + 864e5)) {
        const date = day.toISOString().slice(0, 10);

        if (date > payload.to_date) break;

        days.push({
          date,
          starts: taken.includes(date)
            ? []
            : [8, 9].map(hour => ({ start_time: hourToIso(date, hour), latest_end_time: hourToIso(date, 10) })),
        });
      }

      return Promise.resolve(ok(days));
    });
    vi.spyOn(DansshipAPI.studioRental, 'quote').mockImplementation(quote);
    vi.spyOn(DansshipAPI.studioRental, 'createBooking').mockImplementation(book);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('books the chosen dates paying half and goes on to the payment', async () => {
    open();
    await goToSummary();
    fireEvent.click(button(/La mitad/));
    await enabled('Apartar y pagar');
    fireEvent.click(button('Apartar y pagar'));

    await screen.findByText('Paga para confirmar');
    expect(book).toHaveBeenCalledWith(
      expect.objectContaining({
        room_id: 'nova',
        payment_option: 'fifty_fifty',
        terms_accepted: true,
        dates: [{ start_time: hourToIso(DAY, 8), end_time: hourToIso(DAY, 10) }],
      }),
    );

    fireEvent.click(button('Pagar después'));
    expect(screen.getByTestId('where').textContent).toBe('/studio-rental/requests');
  });

  it('asks again with the same id when the answer never arrived', async () => {
    book.mockResolvedValueOnce({ ok: false, data: null, error: new Error('network'), status: 0 });
    open();
    await goToSummary();
    await enabled('Apartar y pagar');
    fireEvent.click(button('Apartar y pagar'));
    await waitFor(() => expect(book).toHaveBeenCalledTimes(1));
    await enabled('Apartar y pagar');
    // The rental may exist: changing it would book it twice.
    expect(button(/La mitad/).closest('fieldset')?.disabled).toBe(true);
    expect((button('Atrás') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(button('Apartar y pagar'));
    await screen.findByText('Paga para confirmar');

    expect(book.mock.calls[0][0].request_id).toBe(book.mock.calls[1][0].request_id);
  });

  it('has no payment step when the wallet covers it', async () => {
    quote.mockImplementation((payload: RentalQuotePayload) =>
      Promise.resolve(ok(quoteFor(payload, { wallet_amount_applied: '70000', amount_to_charge: '0' }))),
    );
    book.mockResolvedValue(ok(booking({ status: 'confirmed', payments: [] })));
    open();
    await goToSummary();
    await enabled('Confirmar renta');
    fireEvent.click(button('Confirmar renta'));

    await waitFor(() =>
      expect(screen.getByTestId('where').textContent).toBe('/studio-rental/result?rentalId=rental-1&checkout=1'),
    );
  });

  it('has no payment step when the wallet covers the half and the balance is left', async () => {
    quote.mockImplementation((payload: RentalQuotePayload) =>
      Promise.resolve(ok(quoteFor(payload, { wallet_amount_applied: '35000', amount_to_charge: '0' }))),
    );

    const [payment] = booking().payments;

    book.mockResolvedValue(
      ok(
        booking({
          status: 'on_hold',
          payment_option: 'fifty_fifty',
          payments: [
            { ...payment, id: 'deposit', phase: 'deposit', status: 'approved', payment_method_type: 'wallet' },
            { ...payment, id: 'balance', phase: 'balance' },
          ],
        }),
      ),
    );
    open();
    await goToSummary();
    fireEvent.click(button(/La mitad/));
    await enabled('Confirmar renta');
    fireEvent.click(button('Confirmar renta'));

    await waitFor(() =>
      expect(screen.getByTestId('where').textContent).toBe(
        '/studio-rental/result?rentalId=rental-1&intentId=deposit&checkout=1',
      ),
    );
  });

  it('goes back to the dates and marks the one someone else just took', async () => {
    book.mockImplementation(() => {
      taken = [DAY];

      return Promise.resolve({
        ok: false,
        data: null,
        error: new DansshipAPIError({ error_code: 'STUDIO_RENTAL_SLOT_CONFLICT' } as never, 409),
        status: 409,
      });
    });
    open();
    await goToSummary();
    await enabled('Apartar y pagar');
    fireEvent.click(button('Apartar y pagar'));

    await screen.findByText(/Alguien acaba de reservar ese horario/);
    await screen.findByText(/ese horario ya está ocupado/);
    expect((button('Siguiente') as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(button('Quitar esa fecha'));
    expect(screen.queryByText('Tus fechas')).toBeNull();
  });

  it('repeats a date every week', async () => {
    open();
    await pickFirstHour();
    fireEvent.click(button(/Repetir cada semana/));
    fireEvent.click(button('Agregar fechas'));

    const dates = await screen.findByRole('region', { name: 'Tus fechas' });

    await waitFor(() => expect(within(dates).getAllByText(/8:00 – 10:00 a\.m\./)).toHaveLength(4));
  });

  it('rents equipment by type and never more than the room has', async () => {
    open({ ...ROOM, items: [{ resource_type: 'lyra', quantity: 2, price: { price: '25000', bulk_price: '20000' } }] });
    fireEvent.click(button(/Solo elementos/));
    fireEvent.click(button('Agregar Lira'));

    expect((button('Agregar Lira') as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(button('Siguiente'));
    await pickFirstHour();
    await waitFor(() => expect(quote).toHaveBeenCalled());
    expect(quote.mock.calls[0][0]).toMatchObject({ items: [{ resource_type: 'lyra', quantity: 2 }] });
  });
});
