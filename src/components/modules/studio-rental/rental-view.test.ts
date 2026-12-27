import { es } from 'date-fns/locale/es';
import { describe, expect, it } from 'vitest';

import {
  cancellationText,
  datesSummary,
  formatDeadline,
  isPastRental,
  payablePayment,
  paymentOfPhase,
  rentalNextStep,
  rentalState,
  spaceTitle,
} from './rental-view';

import i18n from '@core/i18n';

import type { RentalBooking, RentalBookingPayment } from '@core/api';

const t = i18n.getFixedT('es');

const payment = (changes = {}): RentalBookingPayment => ({
  id: 'p1',
  phase: 'full',
  status: 'pending_manual_review' as RentalBookingPayment['status'],
  payment_method_type: 'transfer',
  amount: '70000.00',
  wallet_amount_applied: '0',
  has_proof: false,
  expires_at: '2026-10-14T20:00:00Z',
  ...changes,
});

const rental = (changes = {}): RentalBooking => ({
  id: 'r1',
  status: 'pending_payment',
  space: { kind: 'room', name: 'Salón Nova', room_id: 'n', space_group_id: null, items: [] },
  dates: [{ start_time: '2099-10-13T15:00:00Z', end_time: '2099-10-13T17:00:00Z', price: '70000' }],
  is_community: false,
  is_bulk: false,
  unit_price: '70000',
  total_price: '70000',
  currency: 'COP',
  payment_option: 'full',
  balance_due_date: null,
  paid_amount: '0',
  pending_amount: '70000',
  payments: [payment()],
  can_cancel: true,
  cancellation_reason: null,
  created_at: '2026-10-12T20:00:00Z',
  ...changes,
});

const slot = (day: string, start = 15, end = 17) => ({
  start_time: `${day}T${start}:00:00Z`,
  end_time: `${day}T${end}:00:00Z`,
});

describe('rental view', () => {
  it('tells the state from the rental, its receipt and its dates', () => {
    const sent = [payment({ has_proof: true })];
    const past = [{ start_time: '2020-01-01T15:00:00Z', end_time: '2020-01-01T17:00:00Z', price: '1' }];

    expect(rentalState(rental())).toBe('pending');
    expect(rentalState(rental({ payments: sent }))).toBe('review');
    expect(rentalState(rental({ status: 'on_hold' }))).toBe('balance');
    expect(rentalState(rental({ status: 'on_hold', payments: sent }))).toBe('balanceReview');
    expect(rentalState(rental({ status: 'confirmed' }))).toBe('confirmed');
    expect(rentalState(rental({ status: 'confirmed', dates: past }))).toBe('done');
    // A balance still owed stays in «Próximas» even if the dates went by.
    expect(isPastRental(rental({ status: 'on_hold', dates: past }))).toBe(false);
    expect(isPastRental(rental({ status: 'cancelled' }))).toBe(true);
  });

  it('only lets pay an open transfer without a receipt', () => {
    expect(payablePayment(rental())?.id).toBe('p1');
    expect(payablePayment(rental({ payments: [payment({ has_proof: true })] }))).toBeUndefined();
    expect(payablePayment(rental({ payments: [payment({ payment_method_type: 'card' })] }))).toBeUndefined();
    expect(payablePayment(rental({ status: 'cancelled' }))).toBeUndefined();
    expect(payablePayment(rental({ payments: [payment({ status: 'approved' })] }))).toBeUndefined();
  });

  it('shows the approved payment of a phase over a rejected one', () => {
    const payments = [
      payment({ id: 'ok', phase: 'balance', status: 'approved' }),
      payment({ id: 'no', phase: 'balance', status: 'rejected' }),
    ];

    expect(paymentOfPhase(rental({ payments }), 'balance')?.id).toBe('ok');
    expect(paymentOfPhase(rental({ payments }), 'deposit')).toBeUndefined();
  });

  it('describes the dates in one line', () => {
    expect(datesSummary([slot('2026-10-13')], t, es)).toBe('Martes 13 de octubre, 10:00 a.m. – 12:00 p.m.');
    expect(datesSummary([slot('2026-10-13'), slot('2026-10-20')], t, es)).toBe(
      'Cada martes, 10:00 a.m. – 12:00 p.m. · 2 sesiones',
    );
    expect(datesSummary([slot('2026-10-13'), slot('2026-10-14')], t, es)).toBe('2 fechas, 10:00 a.m. – 12:00 p.m.');
    expect(datesSummary([slot('2026-10-13'), slot('2026-10-14', 16, 18)], t, es)).toBe('2 fechas');
  });

  it('names the equipment by type and quantity', () => {
    const items = [
      { resource_type: 'pole' as const, quantity: 1 },
      { resource_type: 'lyra' as const, quantity: 2 },
    ];

    expect(spaceTitle({ name: 'Salón Aéreos', items }, t, 'es')).toBe('Salón Aéreos · 1 pole y 2 liras');
  });

  it('says what comes next in Bogotá time', () => {
    expect(rentalNextStep(rental(), t, es)).toContain('miércoles 14 de octubre, 3:00 p.m.');
    expect(rentalNextStep(rental({ status: 'on_hold', balance_due_date: '2099-10-19' }), t, es)).toContain(
      'a más tardar el lunes 19 de octubre',
    );
    // Approved late: still payable, without a day that already went by.
    expect(rentalNextStep(rental({ status: 'on_hold', balance_due_date: '2020-10-19' }), t, es)).toMatch(
      /^Paga .* para confirmar tu renta\.$/,
    );
  });

  it('tells a midnight deadline as the end of the day before', () => {
    expect(formatDeadline('2026-12-29T05:00:00Z', es)).toBe('lunes 28 de diciembre, 11:59 p.m.');
  });

  it('translates the reasons of the API and keeps what an admin wrote', () => {
    expect(cancellationText('Balance payment not received by due date', t)).toBe(
      'No recibimos el saldo a tiempo y el horario quedó libre.',
    );
    expect(cancellationText('El salón está en obra', t)).toBe('El salón está en obra');
    expect(cancellationText(null, t)).toBe('El horario quedó libre.');
  });
});
