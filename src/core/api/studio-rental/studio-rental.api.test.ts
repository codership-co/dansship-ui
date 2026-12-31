import { describe, expect, it, vi } from 'vitest';

import { StudioRentalAPI } from './studio-rental.api';

describe('StudioRentalAPI', () => {
  it('always sends a body when cancelling: the API rejects an empty request', async () => {
    const callNoError = vi.fn();

    await new StudioRentalAPI({ callNoError } as never).cancelRequest('r1');

    expect(callNoError).toHaveBeenCalledWith({
      path: '/studio-rentals/requests/r1/cancel',
      method: 'POST',
      data: {},
    });
  });
});
