import { es } from 'date-fns/locale';
import { describe, expect, it } from 'vitest';

import {
  birthdayContactLines,
  birthdayDayLabel,
  birthdayMonthLabel,
  birthdayPeriodLabel,
  defaultBirthdayFilters,
} from './birthday-report.helpers';

describe('birthday report helpers', () => {
  it('opens on this week and Comunidad Dansship with the current month ready', () => {
    expect(defaultBirthdayFilters(new Date(2026, 11, 15))).toEqual({ period: 'week', group: 'community', month: 12 });
    // 1 Jan 01:00 UTC is still 31 December in Bogotá.
    expect(defaultBirthdayFilters(new Date('2027-01-01T01:00:00Z')).month).toBe(12);
  });

  it('labels the day without the year and without shifting the date', () => {
    expect(birthdayDayLabel({ celebration_date: '2026-12-15' }, es)).toBe('mar 15 dic');
    expect(birthdayDayLabel({ celebration_date: '2027-01-01' }, es)).not.toContain('2027');
  });

  it('labels months and the resolved period', () => {
    expect(birthdayMonthLabel(2, es)).toBe('Febrero');
    expect(birthdayPeriodLabel('2026-12-28', '2027-01-03', es)).toBe('28 dic – 3 ene');
  });

  it('shows own contact on two lines', () => {
    expect(birthdayContactLines({ email: 'a@x.com', phone: '+57 300', guardian_name: null })).toEqual({
      guardian: null,
      primary: 'a@x.com',
      secondary: '+57 300',
    });
  });

  it('shows the guardian of a minor and the guardian channels', () => {
    expect(birthdayContactLines({ email: 'g@x.com', phone: null, guardian_name: 'Paula' })).toEqual({
      guardian: 'Paula',
      primary: null,
      secondary: 'g@x.com',
    });
  });

  it('handles a row without contact', () => {
    expect(birthdayContactLines({ email: null, phone: null, guardian_name: null })).toEqual({
      guardian: null,
      primary: null,
      secondary: null,
    });
  });
});
