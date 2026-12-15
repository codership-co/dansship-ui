import { describe, expect, it, vi } from 'vitest';

import { GiftsAPI } from './gifts.api';

function apiWithSpy() {
  const callNoError = vi.fn().mockResolvedValue({ ok: true, data: {} });

  return { api: new GiftsAPI({ callNoError } as never), callNoError };
}

describe('GiftsAPI (ADR-074)', () => {
  it('previews a gift by email token or by card code', async () => {
    const { api, callNoError } = apiWithSpy();

    await api.previewClaim({ kind: 'token', value: 'tok' });
    await api.previewClaim({ kind: 'code', value: 'card' });

    expect(callNoError.mock.calls[0][0]).toEqual({ path: '/gifts/claim', method: 'GET', params: { token: 'tok' } });
    expect(callNoError.mock.calls[1][0]).toEqual({ path: '/gifts/claim', method: 'GET', params: { code: 'card' } });
  });

  it('claims through the endpoint that matches the key', async () => {
    const { api, callNoError } = apiWithSpy();

    await api.claimByKey({ kind: 'token', value: 'tok' });
    await api.claimByKey({ kind: 'code', value: 'card' });

    expect(callNoError.mock.calls[0][0]).toMatchObject({
      path: '/gifts/claim',
      method: 'POST',
      data: { token: 'tok' },
    });
    expect(callNoError.mock.calls[1][0]).toMatchObject({
      path: '/gifts/claim/card',
      method: 'POST',
      data: { code: 'card' },
    });
  });

  it('changes the send date of a sent gift', async () => {
    const { api, callNoError } = apiWithSpy();

    await api.changeSendDate('gift-1', '2026-12-24');

    expect(callNoError.mock.calls[0][0]).toEqual({
      path: '/gifts/gift-1/send-date',
      method: 'PATCH',
      data: { send_date: '2026-12-24' },
    });
  });

  it('builds the public card image URL with the code escaped', () => {
    const { api } = apiWithSpy();

    expect(api.cardImageUrl('a/b')).toMatch(/\/gifts\/cards\/a%2Fb\/image$/);
  });
});
