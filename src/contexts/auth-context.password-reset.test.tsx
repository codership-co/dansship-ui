import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthProvider, useAuth } from './auth-context';

import { DansshipAPI, DansshipAPIError, type DansshipResponseError, type User } from '@core/api';
import { AUTH_SESSION_KEY } from '@core/constants';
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

describe('password reset with an open session', () => {
  const signedIn = { id: 'u-1', email: 'a@example.com', roles: [], permissions: [] } as unknown as User;

  function Session() {
    const { sessionStatus, getProfile } = useAuth();
    const { pathname } = useLocation();

    return (
      <>
        <p>{`${sessionStatus} ${pathname}`}</p>
        <button onClick={() => void getProfile()}>refresh</button>
        <Actions />
      </>
    );
  }

  function renderAt(path: string) {
    render(
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <Session />
        </AuthProvider>
      </MemoryRouter>,
    );
  }

  beforeEach(() => {
    vi.spyOn(toast, 'error').mockReturnValue(1);
    vi.spyOn(toast, 'success').mockReturnValue(1);
    vi.spyOn(DansshipAPI.auth, 'getProfile').mockResolvedValue({
      id: 'u-1',
      email: 'a@example.com',
      roles: [],
      permissions: [],
    } as unknown as User);
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('closes the session and opens the sign-in page with only the success notice', async () => {
    localStorage.setItem(AUTH_SESSION_KEY, '1');
    vi.spyOn(DansshipAPI.auth, 'resetPassword').mockResolvedValue(undefined as never);
    renderAt('/profile');
    await screen.findByText('authenticated /profile');

    fireEvent.click(screen.getByText('reset'));

    expect(await screen.findByText('anonymous /auth/login')).toBeInTheDocument();
    expect(localStorage.getItem(AUTH_SESSION_KEY)).toBeNull();
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it.each([
    ['arrives', (late: PromiseWithResolvers<User>) => late.resolve(signedIn)],
    ['fails', (late: PromiseWithResolvers<User>) => late.reject(new Error('network'))],
  ])('stays signed out when a profile asked before the change %s later', async (_, settle) => {
    localStorage.setItem(AUTH_SESSION_KEY, '1');
    vi.spyOn(DansshipAPI.auth, 'resetPassword').mockResolvedValue(undefined as never);
    renderAt('/profile');
    await screen.findByText('authenticated /profile');

    const late = Promise.withResolvers<User>();
    vi.mocked(DansshipAPI.auth.getProfile).mockReturnValue(late.promise);
    fireEvent.click(screen.getByText('refresh'));
    fireEvent.click(screen.getByText('reset'));
    await screen.findByText('anonymous /auth/login');

    await act(async () => settle(late));

    expect(screen.getByText('anonymous /auth/login')).toBeInTheDocument();
  });

  it('keeps the session open when the code is wrong', async () => {
    localStorage.setItem(AUTH_SESSION_KEY, '1');
    vi.spyOn(DansshipAPI.auth, 'resetPassword').mockRejectedValue(apiError('AUTH_OTP_INVALID', 400));
    renderAt('/profile');
    await screen.findByText('authenticated /profile');

    fireEvent.click(screen.getByText('reset'));

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(screen.getByText('authenticated /profile')).toBeInTheDocument();
    expect(localStorage.getItem(AUTH_SESSION_KEY)).toBe('1');
  });

  it('leaves the browser storage alone when nobody is signed in', async () => {
    localStorage.setItem('kept', 'yes');
    vi.spyOn(DansshipAPI.auth, 'resetPassword').mockResolvedValue(undefined as never);
    renderAt('/auth/reset-password');

    fireEvent.click(await screen.findByText('reset'));

    expect(await screen.findByText('anonymous /auth/login')).toBeInTheDocument();
    expect(localStorage.getItem('kept')).toBe('yes');
  });
});
