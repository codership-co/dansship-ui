import { describe, expect, it } from 'vitest';

import { countEnrolled, groupEventRosterByPurchase } from './roster';

import type { EventRosterEntry, RosterStudent } from '@core/api';

function entry(overrides: Partial<EventRosterEntry> & Pick<EventRosterEntry, 'id' | 'purchase_id'>): EventRosterEntry {
  return {
    user_id: `user-${overrides.id}`,
    display_name: 'Student',
    email: 'student@example.com',
    status: 'confirmed',
    source: 'direct',
    combo_id: null,
    combo_name: null,
    created_at: '2026-09-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('countEnrolled', () => {
  it('leaves cancelled bookings out', () => {
    const statuses: Array<RosterStudent['status']> = ['active', 'attended', 'no_show', 'cancelled'];
    const students = statuses.map(status => ({
      id: status,
      user_id: status,
      status,
      created_at: '',
    }));

    expect(countEnrolled(students)).toBe(3);
  });
});

describe('groupEventRosterByPurchase', () => {
  it('keeps a single registrant as its own group', () => {
    const rows = [entry({ id: 'a', purchase_id: 'p1', display_name: 'Ana' })];

    expect(groupEventRosterByPurchase(rows)).toEqual([{ purchaseId: 'p1', members: [rows[0]] }]);
  });

  it('groups pair members that share a purchase, preserving direct vs combo source', () => {
    const rows = [
      entry({
        id: 'a',
        purchase_id: 'combo-purchase',
        display_name: 'Ana Pérez',
        source: 'combo',
        combo_id: 'combo-1',
        combo_name: 'Pack salsa',
      }),
      entry({ id: 'b', purchase_id: 'solo', display_name: 'Carlos Solo', source: 'direct' }),
      entry({
        id: 'c',
        purchase_id: 'combo-purchase',
        display_name: 'Luis Gómez',
        source: 'combo',
        combo_id: 'combo-1',
        combo_name: 'Pack salsa',
      }),
    ];

    const groups = groupEventRosterByPurchase(rows);

    expect(groups).toHaveLength(2);
    expect(groups[0]?.purchaseId).toBe('combo-purchase');
    expect(groups[0]?.members.map(member => member.display_name)).toEqual(['Ana Pérez', 'Luis Gómez']);
    expect(groups[0]?.members.every(member => member.source === 'combo')).toBe(true);
    expect(groups[1]?.members.map(member => member.display_name)).toEqual(['Carlos Solo']);
    expect(groups[1]?.members[0]?.source).toBe('direct');
  });
});
