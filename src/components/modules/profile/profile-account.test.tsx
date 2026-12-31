import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProfileAccount } from './profile-account';

import { type AuthUser, DansshipAPI } from '@core/api';
import '@core/i18n';

const user = { email: 'ana@example.com', hasPassword: true, hasGoogle: true, isInstructor: false, isCoach: false };

vi.mock('@contexts', async original => ({
  ...(await original<object>()),
  useAuth: () => ({ user, getProfile: vi.fn(), forgotPassword: vi.fn(), resetPassword: vi.fn() }),
}));

// Radix measures its checkboxes; jsdom has no ResizeObserver.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const ok = (data: unknown) => ({ ok: true, data }) as never;
const profile = {
  full_name: 'Ana Ríos',
  city: 'Bogotá',
  goal: { option: 'reduceStress', custom_text: null, started_at: '2026-08-03T15:00:00Z' },
  preferences: { disciplines: ['poleDance'], preferred_schedules: ['saturday'], current_level: 'beginner' },
} as AuthUser;
const onChanged = vi.fn(() => Promise.resolve());

const renderAt = (path = '/profile') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <ProfileAccount profile={profile} isLoading={false} onChanged={onChanged} />
    </MemoryRouter>,
  );

describe('ProfileAccount', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(DansshipAPI.notifications, 'getMyPreferences').mockResolvedValue(
      ok([{ type: 'schedule_published', enabled: false }]),
    );
    vi.spyOn(DansshipAPI.classLevels, 'listMine').mockResolvedValue(ok({ items: [] }));
    vi.spyOn(DansshipAPI.goals, 'getOptions').mockResolvedValue(ok({ options: [], custom_text_max_length: 50 }));
  });
  afterEach(cleanup);

  it('says what each section has', async () => {
    renderAt();

    expect(screen.getByText('Ana Ríos · Bogotá')).toBeInTheDocument();
    expect(screen.getByText('Pole Dance · Sábados')).toBeInTheDocument();
    expect(screen.getByText('ana@example.com · Google vinculado')).toBeInTheDocument();
    expect(await screen.findByText('Apagaste: Horario nuevo')).toBeInTheDocument();
    expect(screen.queryByText('Certificaciones')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens the notifications from the link in the emails', async () => {
    renderAt('/profile?section=emails');

    expect(screen.getByRole('dialog', { name: 'Notificaciones' })).toBeInTheDocument();
    expect(await screen.findByRole('switch')).not.toBeChecked();
  });

  it('edits the preferences with the form of the registration, filled in', async () => {
    const update = vi.spyOn(DansshipAPI.auth, 'updateProfile').mockResolvedValue({} as never);
    renderAt();

    fireEvent.click(screen.getByRole('button', { name: 'Editar Preferencias' }));
    expect(screen.getByRole('radio', { name: 'Soltar el estrés' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Tonificar mi cuerpo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(update).toHaveBeenCalledWith({
      preferences: expect.objectContaining({ goal: { option: 'buildBody' }, disciplines: ['poleDance'] }),
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks for the code in the same window to change the password', async () => {
    const send = vi.spyOn(DansshipAPI.auth, 'forgotPassword').mockResolvedValue({} as never);
    renderAt();

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar Contraseña y acceso' }));
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Enviarme el código' }));

    expect(await screen.findByLabelText('Código OTP')).toBeInTheDocument();
    expect(send).toHaveBeenCalledWith({ email: 'ana@example.com' });
  });
});
