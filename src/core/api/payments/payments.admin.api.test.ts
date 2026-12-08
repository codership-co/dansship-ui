import { describe, expect, it, vi } from 'vitest';

import { PaymentsAdminAPI } from './payments.admin.api';

function apiWithSpy() {
  const callNoError = vi.fn().mockResolvedValue({
    ok: true,
    data: { items: [], total: 0, page: 1, page_size: 20, summary: {} },
  });

  return { api: new PaymentsAdminAPI({ callNoError } as never), callNoError };
}

describe('PaymentsAdminAPI.getAdminPaymentsPage', () => {
  it('asks the person list for one page of the existing payments list', async () => {
    const { api, callNoError } = apiWithSpy();

    await api.getAdminPaymentsPage({ user_id: 'person-1', status: 'approved' as never }, 2, 20);

    expect(callNoError).toHaveBeenCalledWith(
      expect.objectContaining({
        path: '/admin/payments/page',
        method: 'GET',
        params: { user_id: 'person-1', status: 'approved', page: '2', page_size: '20' },
      }),
      expect.any(Function),
    );
  });

  it('asks the wallet for the ten approved payments', async () => {
    const { api, callNoError } = apiWithSpy();

    await api.getAdminPaymentsPage({ user_id: 'person-1', status: 'approved' as never }, 1, 10);

    expect(callNoError.mock.calls[0][0].params).toEqual({
      user_id: 'person-1',
      status: 'approved',
      page: '1',
      page_size: '10',
    });
  });
});
