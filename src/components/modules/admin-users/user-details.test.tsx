import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UserDetails } from './user-details';

import { type AdminUserDetailsResponse, type AppUsage } from '@core/api';
import '@core/i18n';

vi.mock('@contexts', () => ({ useOrPermissions: () => false }));

const device: AppUsage['devices'][number] = {
  platform: 'ios',
  model: 'iPhone17,1',
  os_version: '26.3',
  app_version: '1.0.0',
  notification_permission: 'not_determined',
  first_seen_at: '2026-12-01T15:00:00Z',
  last_seen_at: '2026-12-31T15:00:00Z',
};

function show(app_usage: AppUsage | null) {
  const user = { id: 'u', full_name: 'Ada', roles: [], goal: null, goal_history: [], app_usage };

  render(
    <MemoryRouter>
      <UserDetails user={user as unknown as AdminUserDetailsResponse} isLoading={false} hasError={false} />
    </MemoryRouter>,
  );
}

describe('UserDetails, mobile app', () => {
  afterEach(cleanup);

  it('shows the phone of someone who uses the app', () => {
    show({ uses_app: true, active_window_days: 30, devices: [device] });
    expect(screen.getByText('Usa la app')).toBeInTheDocument();
    expect(screen.getByText('iPhone17,1 · iOS 26.3')).toBeInTheDocument();
    expect(screen.getByText('Notificaciones: sin preguntar')).toBeInTheDocument();
  });

  it('tells apart who stopped using it and who never did', () => {
    show({ uses_app: false, active_window_days: 30, devices: [device] });
    expect(screen.getByText('No la abre hace más de 30 días')).toBeInTheDocument();
    cleanup();
    show({ uses_app: false, active_window_days: 30, devices: [] });
    expect(screen.getByText('No ha usado la app')).toBeInTheDocument();
  });

  it('says nothing about a minor in the care of someone', () => {
    show(null);
    expect(screen.queryByText('App móvil')).not.toBeInTheDocument();
  });
});
