import { describe, expect, it, vi } from 'vitest';

import { BookingsAPI } from '../bookings/bookings.api';

import { SubscriptionsAdminAPI } from './subscriptions.admin.api';
import { SubscriptionsAPI } from './subscriptions.api';

function spy() {
  return vi.fn().mockResolvedValue({ ok: true, data: null });
}

describe.each([
  ['student', (callNoError: never) => new SubscriptionsAPI(callNoError), '/subscriptions'],
  ['admin', (callNoError: never) => new SubscriptionsAdminAPI(callNoError), '/admin/subscriptions'],
] as const)('freeze calls (%s)', (_who, build, prefix) => {
  it('previews a freeze from a chosen day, and new dates for a scheduled one', async () => {
    const callNoError = spy();
    const api = build({ callNoError } as never);

    await api.previewFreeze('sub-1', { days: 5, start_date: '2026-12-15' });
    await api.previewFreeze('sub-1', { days: 6, start_date: '2026-12-16' }, true);

    expect(callNoError.mock.calls[0][0]).toEqual({
      path: `${prefix}/sub-1/freeze-preview`,
      method: 'GET',
      params: { days: 5, start_date: '2026-12-15' },
    });
    expect(callNoError.mock.calls[1][0].params).toEqual({ days: 6, start_date: '2026-12-16', reschedule: true });
  });

  it('freezes, changes the dates and cancels a scheduled freeze', async () => {
    const callNoError = spy();
    const api = build({ callNoError } as never);

    await api.freeze('sub-1', { days: 5, start_date: '2026-12-15' });
    await api.rescheduleFreeze('sub-1', { days: 4, start_date: '2026-12-16' });
    await api.cancelScheduledFreeze('sub-1');

    expect(callNoError.mock.calls.map(([request]) => [request.method, request.path, request.data])).toEqual([
      ['POST', `${prefix}/sub-1/freeze`, { days: 5, start_date: '2026-12-15' }],
      ['PUT', `${prefix}/sub-1/scheduled-freeze`, { days: 4, start_date: '2026-12-16' }],
      ['DELETE', `${prefix}/sub-1/scheduled-freeze`, undefined],
    ]);
    expect(callNoError.mock.calls.every(call => typeof call[1] === 'function')).toBe(true);
  });
});

describe('BookingsAPI.getClassEligibility', () => {
  it('asks for the class, and for the attendee only when booking for someone else', async () => {
    const callNoError = spy();
    const api = new BookingsAPI({ callNoError } as never);

    await api.getClassEligibility('class-1');
    await api.getClassEligibility('class-1', 'minor-1');

    expect(callNoError.mock.calls[0][0]).toEqual({
      path: '/bookings/eligibility',
      method: 'GET',
      params: { scheduled_class_id: 'class-1' },
    });
    expect(callNoError.mock.calls[1][0].params).toEqual({ scheduled_class_id: 'class-1', attendee_user_id: 'minor-1' });
  });
});
