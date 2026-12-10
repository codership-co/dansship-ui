import { describe, expect, it, vi } from 'vitest';

import { DANSSHIP_ERROR_CODE, DansshipAPIError, type DansshipResponseError } from './dansship.error';
import { notifyIfProfileRequired, onProfileRequired } from './profile-required';

const apiError = (errorCode: string) =>
  new DansshipAPIError({ error_code: errorCode, message: 'x' } as unknown as DansshipResponseError, 403, 'x');

describe('profile required notifications', () => {
  it('notifies listeners on ONBOARDING_REQUIRED only', () => {
    const listener = vi.fn();
    const unsubscribe = onProfileRequired(listener);

    notifyIfProfileRequired(apiError(DANSSHIP_ERROR_CODE.PERMISSION_DENIED));
    notifyIfProfileRequired(new Error('network'));
    expect(listener).not.toHaveBeenCalled();

    notifyIfProfileRequired(apiError(DANSSHIP_ERROR_CODE.ONBOARDING_REQUIRED));
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    notifyIfProfileRequired(apiError(DANSSHIP_ERROR_CODE.ONBOARDING_REQUIRED));
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
