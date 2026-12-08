import { describe, expect, it, vi } from 'vitest';

import { PaymentsAdminAPI } from './payments.admin.api';

function apiWithSpy() {
  const callNoError = vi.fn().mockResolvedValue({ ok: true, data: { items: [], total: 0, limit: 20, offset: 0 } });

  return { api: new PaymentsAdminAPI({ callNoError } as never), callNoError };
}

describe('PaymentsAdminAPI.getAdminPayments', () => {
  it('asks for one page with limit and offset', async () => {
    const { api, callNoError } = apiWithSpy();

    await api.getAdminPayments({
      user_id: 'person-1',
      status: 'approved' as never,
      limit: 20,
      offset: 40,
    });

    expect(callNoError).toHaveBeenCalledWith(
      expect.objectContaining({
        path: '/admin/payments',
        method: 'GET',
        params: { user_id: 'person-1', status: 'approved', limit: 20, offset: 40 },
      }),
      expect.any(Function),
    );
  });

  it('asks the wallet for the ten approved payments', async () => {
    const { api, callNoError } = apiWithSpy();

    await api.getAdminPayments({ user_id: 'person-1', status: 'approved' as never, limit: 10, offset: 0 });

    expect(callNoError.mock.calls[0][0].params).toEqual({
      user_id: 'person-1',
      status: 'approved',
      limit: 10,
      offset: 0,
    });
  });
});
