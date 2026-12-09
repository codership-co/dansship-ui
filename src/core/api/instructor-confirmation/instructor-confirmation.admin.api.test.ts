import { describe, expect, it, vi } from 'vitest';

import { InstructorConfirmationAdminAPI } from './instructor-confirmation.admin.api';

function apiWithSpy() {
  const callNoError = vi.fn().mockResolvedValue({ ok: true, data: {} });

  return { api: new InstructorConfirmationAdminAPI({ callNoError } as never), callNoError };
}

describe('InstructorConfirmationAdminAPI', () => {
  it('reads and updates the general rule', async () => {
    const { api, callNoError } = apiWithSpy();
    const payload = {
      morning_lead_minutes: 600,
      afternoon_lead_minutes: 240,
      min_students: 2,
      wait_until_minutes: 120,
    };

    await api.getSettings();
    await api.updateSettings(payload);

    expect(callNoError.mock.calls[0][0]).toEqual({ path: '/admin/instructor-confirmation/settings', method: 'GET' });
    expect(callNoError.mock.calls[1][0]).toEqual({
      path: '/admin/instructor-confirmation/settings',
      method: 'PUT',
      data: payload,
    });
  });

  it('reads and replaces the whole set of an instructor', async () => {
    const { api, callNoError } = apiWithSpy();
    const rules = [{ weekday: 6, day_part: 'morning' as const, timing: 'lead' as const, lead_minutes: 60 }];

    await api.getRules('profile-1');
    await api.replaceRules('profile-1', rules);

    expect(callNoError.mock.calls[0][0]).toEqual({
      path: '/admin/instructors/profile-1/confirmation-rules',
      method: 'GET',
    });
    expect(callNoError.mock.calls[1][0]).toEqual({
      path: '/admin/instructors/profile-1/confirmation-rules',
      method: 'PUT',
      data: { rules },
    });
  });
});
