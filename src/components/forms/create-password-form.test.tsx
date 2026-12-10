import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CreatePasswordForm } from './create-password-form';

import '@core/i18n';

const createPassword = vi.fn();

vi.mock('@contexts', () => ({
  useAuth: () => ({ createPassword }),
}));

const renderForm = (token = 'token-1') =>
  render(
    <MemoryRouter>
      <CreatePasswordForm token={token} />
    </MemoryRouter>,
  );

const fillPasswords = () => {
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'Segura-2026' } });
  fireEvent.change(screen.getByLabelText('Confirmar Contraseña'), { target: { value: 'Segura-2026' } });
};

describe('CreatePasswordForm', () => {
  afterEach(() => {
    cleanup();
    createPassword.mockReset();
  });

  it('sends the token with the password', async () => {
    createPassword.mockResolvedValue({ ok: true });
    renderForm();
    fillPasswords();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y entrar' }));

    await waitFor(() =>
      expect(createPassword).toHaveBeenCalledWith({
        token: 'token-1',
        password: 'Segura-2026',
        confirm_password: 'Segura-2026',
      }),
    );
  });

  it('tells the person to sign in when the link was already used', async () => {
    createPassword.mockResolvedValue({ ok: false, errorCode: 'ACCOUNT_CLAIM_LINK_USED' });
    renderForm();
    fillPasswords();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y entrar' }));

    expect(await screen.findByText(/Este enlace ya se usó/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ir a iniciar sesión' })).toBeInTheDocument();
  });

  it('explains a missing token without showing the form', () => {
    renderForm('');

    expect(screen.getByText(/Este enlace ya no sirve/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar y entrar' })).not.toBeInTheDocument();
  });
});
