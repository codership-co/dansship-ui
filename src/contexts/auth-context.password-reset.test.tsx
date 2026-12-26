import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthProvider, useAuth } from './auth-context';

import { DansshipAPI, DansshipAPIError, type DansshipResponseError } from '@core/api';
import '@core/i18n';

vi.mock('./feature-flags.context', () => ({
  FEATURE_FLAG: {},
  useEnabledFeatureFlag: () => true,
}));

function apiError(code: string, status: number) {
  const body = { error_code: code, message: code } as unknown as DansshipResponseError;

  return new DansshipAPIError(body, status, code);
}

function Actions() {
  const { forgotPassword, resetPassword } = useAuth();

  return (
    <>
      <button onClick={() => forgotPassword({ email: 'a@example.com' })}>forgot</button>
      <button
        onClick={() =>
          resetPassword({ email: 'a@example.com', code: '123456', new_password: 'newpassword123' } as Parameters<
            typeof resetPassword
          >[0])
        }
      >
        reset
      </button>
    </>
  );
}

describe('password reset errors', () => {
  beforeEach(() => {
    vi.spyOn(toast, 'error').mockReturnValue(1);
    render(
      <MemoryRouter>
        <AuthProvider>
          <Actions />
        </AuthProvider>
      </MemoryRouter>,
    );
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it.each([
    ['AUTH_OTP_ATTEMPTS_EXCEEDED', 429, 'Demasiados intentos con el código'],
    ['TOO_MANY_REQUESTS', 429, 'Hiciste muchos intentos seguidos. Espera un minuto y vuelve a intentarlo.'],
    ['AUTH_OTP_INVALID', 400, 'Código OTP inválido o vencido'],
  ])('explains %s when resetting', async (code, status, title) => {
    vi.spyOn(DansshipAPI.auth, 'resetPassword').mockRejectedValue(apiError(code, status));
    fireEvent.click(await screen.findByText('reset'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(vi.mocked(toast.error).mock.calls[0][0]).toBe(title);
  });

  it.each([
    ['TOO_MANY_REQUESTS', 429, 'Hiciste muchos intentos seguidos. Espera un minuto y vuelve a intentarlo.'],
    ['INTERNAL_SERVER_ERROR', 500, 'Error al enviar instrucciones de restablecimiento'],
  ])('tells the person when the code could not be requested (%s)', async (code, status, title) => {
    vi.spyOn(DansshipAPI.auth, 'forgotPassword').mockRejectedValue(apiError(code, status));
    fireEvent.click(await screen.findByText('forgot'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(vi.mocked(toast.error).mock.calls[0][0]).toBe(title);
  });
});
