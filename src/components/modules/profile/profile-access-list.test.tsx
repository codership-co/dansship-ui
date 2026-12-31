import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProfileAccessList } from './profile-access-list';

import { useEnabledFeatureFlag, useStudentSession } from '@contexts';
import { DansshipAPI } from '@core/api';
import '@core/i18n';

vi.mock('@contexts', async importOriginal => ({
  ...(await importOriginal<object>()),
  useAuth: () => ({ user: { id: 'u-1' } }),
  useEnabledFeatureFlag: vi.fn(),
  useStudentSession: vi.fn(),
}));

const ok = (data: unknown) => ({ ok: true, data }) as never;

function givenBookings(items: Array<object>) {
  vi.mocked(useStudentSession).mockReturnValue({ bookings: items, bookingsResponse: { data: { items } } } as never);
}

function renderList() {
  render(
    <MemoryRouter>
      <ProfileAccessList />
    </MemoryRouter>,
  );
}

describe('ProfileAccessList bookings', () => {
  beforeEach(() => {
    vi.mocked(useEnabledFeatureFlag).mockReturnValue(true);
    vi.spyOn(DansshipAPI.eventos, 'listMyRegistrations').mockResolvedValue(ok([]));
    vi.spyOn(DansshipAPI.participation, 'listMine').mockResolvedValue(ok([]));
    vi.spyOn(DansshipAPI.studioRental, 'getMyBookings').mockResolvedValue(ok([]));
    vi.spyOn(DansshipAPI.gifts, 'listReceived').mockResolvedValue(ok([]));
    vi.spyOn(DansshipAPI.wallets, 'getMine').mockResolvedValue(ok({ balance: 0 }));
    vi.spyOn(DansshipAPI.figures, 'getSavedFigures').mockResolvedValue(ok([]));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('comes first and shows the Bogotá date of the next reservation', async () => {
    givenBookings([{ id: 'b1', scheduled_class: { start_time: '2027-06-11T01:00:00Z' } }]);
    renderList();

    const link = await screen.findByRole('link', { name: /Mis Reservas\s*10 de junio/ });

    expect(link).toHaveAttribute('href', '/profile/bookings');
    expect(screen.getAllByRole('link')[0]).toBe(link);
  });

  it('says there is none when nothing is ahead', async () => {
    givenBookings([]);
    renderList();

    expect(await screen.findByRole('link', { name: /Mis Reservas\s*Ninguna/ })).toBeInTheDocument();
  });

  it('shows no value when a source could not be read', async () => {
    givenBookings([]);
    vi.mocked(DansshipAPI.eventos.listMyRegistrations).mockResolvedValue({ ok: false, data: null } as never);
    renderList();

    await screen.findByText('$ 0', { exact: false });
    expect(screen.getByRole('link', { name: 'Mis Reservas' })).toBeInTheDocument();
  });

  it('is hidden while the bookings page is off', () => {
    givenBookings([]);
    vi.mocked(useEnabledFeatureFlag).mockReturnValue(false);
    renderList();

    expect(screen.queryByRole('link', { name: /Mis Reservas/ })).not.toBeInTheDocument();
  });
});
