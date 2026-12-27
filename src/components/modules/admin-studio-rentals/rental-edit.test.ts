import { describe, expect, it } from 'vitest';

import { editProblem, hasBalanceTerm, toEditForm, toEditPayload } from './rental-edit';

import type { AdminRental } from '@core/api';

const rental = (changes = {}) =>
  ({
    id: 'r1',
    dates: [
      { start_time: '2027-01-12T14:00:00+00:00', end_time: '2027-01-12T16:00:00+00:00', price: '70000' },
      { start_time: '2027-01-19T14:00:00+00:00', end_time: '2027-01-19T16:00:00+00:00', price: '70000' },
    ],
    total_price: '140000.00',
    payment_option: 'fifty_fifty',
    stage: 'balance_pending',
    balance_term: 'general',
    balance_due_date: '2027-01-11',
    can_edit_total: true,
    ...changes,
  }) as AdminRental;

describe('rental edit', () => {
  it('reads the dates in Bogotá hours', () => {
    expect(toEditForm(rental()).dates[0]).toEqual({ day: '2027-01-12', start: 9, end: 11 });
  });

  it('sends nothing when nothing changed', () => {
    expect(toEditPayload(rental(), toEditForm(rental()))).toBeNull();
  });

  it('sends only what changed', () => {
    const form = toEditForm(rental());
    const dates = [form.dates[0], { day: '2027-01-20', start: 10, end: 12 }];

    expect(toEditPayload(rental(), { ...form, total: '120000' })).toEqual({ total_price: '120000' });
    expect(toEditPayload(rental(), { ...form, dates })).toEqual({
      dates: [
        { start_time: '2027-01-12T14:00:00.000Z', end_time: '2027-01-12T16:00:00.000Z' },
        { start_time: '2027-01-20T15:00:00.000Z', end_time: '2027-01-20T17:00:00.000Z' },
      ],
    });
  });

  it('sends the fixed date only with its term, and never saves it for the person', () => {
    const form = { ...toEditForm(rental()), always: true, dueDate: '2027-01-15' };

    expect(toEditPayload(rental(), { ...form, term: 'custom' })).toEqual({
      balance_term: 'custom',
      balance_due_date: '2027-01-15',
    });
    expect(toEditPayload(rental(), { ...form, term: 'last_date' })).toEqual({
      balance_term: 'last_date',
      always_for_person: true,
    });
  });

  it('never sends a total or a term the rental does not accept', () => {
    const locked = rental({ can_edit_total: false, payment_option: 'full', stage: 'confirmed' });

    expect(hasBalanceTerm(locked)).toBe(false);
    expect(toEditPayload(locked, { ...toEditForm(locked), total: '1', term: 'last_date' })).toBeNull();
  });

  it('finds what is wrong before saving', () => {
    const form = toEditForm(rental());

    const twice = rental({ dates: [rental().dates[0], rental().dates[0]] });

    expect(editProblem(rental(), form)).toBeNull();
    // Old rentals may have two schedules on one day.
    expect(editProblem(twice, toEditForm(twice))).toBeNull();
    expect(editProblem(rental(), { ...form, dates: [form.dates[0], form.dates[0]] })).toBe('invalidDates');
    expect(editProblem(rental(), { ...form, dates: [{ day: '2027-01-12', start: 11, end: 11 }] })).toBe('invalidHours');
    expect(editProblem(rental(), { ...form, total: '' })).toBe('missingTotal');
    expect(editProblem(rental(), { ...form, term: 'custom', dueDate: '' })).toBe('missingDueDate');
  });
});
