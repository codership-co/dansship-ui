import { describe, expect, it, vi } from 'vitest';

import { PaymentsAdminAPI } from './payments.admin.api';

function apiWithSpy() {
  const callNoError = vi.fn().mockResolvedValue({
    ok: true,
    data: { items: [], total: 0, page: 1, page_size: 20, summary: {} },
  });

  return { api: new PaymentsAdminAPI({ callNoError } as never), callNoError };
}

describe('PaymentsAdminAPI.getAdminPayments', () => {
  it('asks the person list for one page of the existing payments list', async () => {
    const { api, callNoError } = apiWithSpy();

    await api.getAdminPayments({ user_id: 'person-1', status: 'approved' as never }, 2, 20);

    expect(callNoError).toHaveBeenCalledWith(
      expect.objectContaining({
        path: '/admin/payments',
        method: 'GET',
        params: { user_id: 'person-1', status: 'approved', page: '2', page_size: '20' },
      }),
      expect.any(Function),
    );
  });

  it('asks the wallet for the ten approved payments', async () => {
    const { api, callNoError } = apiWithSpy();

    await api.getAdminPayments({ user_id: 'person-1', status: 'approved' as never }, 1, 10);

    expect(callNoError.mock.calls[0][0].params).toEqual({
      user_id: 'person-1',
      status: 'approved',
      page: '1',
      page_size: '10',
    });
  });
});

describe('PaymentsAdminAPI.updateGiftDelivery', () => {
  it('sends the new send date and recipient email of the payment gift', async () => {
    const { api, callNoError } = apiWithSpy();

    await api.updateGiftDelivery('intent-1', { send_date: '2026-12-24', recipient_email: 'para@example.com' });

    expect(callNoError.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        path: '/admin/payments/intent-1/gift-delivery',
        method: 'PATCH',
        data: { send_date: '2026-12-24', recipient_email: 'para@example.com' },
      }),
    );
  });
});
