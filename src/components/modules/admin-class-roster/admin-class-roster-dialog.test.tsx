import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminClassRosterDialog } from './admin-class-roster-dialog';

import { DansshipAPI } from '@core/api';
import '@core/i18n';

vi.mock('@contexts', async () => {
  const actual = await vi.importActual<typeof import('@contexts')>('@contexts');

  return {
    ...actual,
    useOrPermissions: () => false,
  };
});

const pairRoster = [
  {
    id: 'reg-1',
    user_id: 'user-1',
    display_name: 'Ana Pérez',
    email: 'ana@example.com',
    status: 'confirmed' as const,
    source: 'combo' as const,
    combo_id: 'combo-1',
    combo_name: 'Pack salsa',
    purchase_id: 'purchase-pair',
    created_at: '2026-09-01T15:00:00.000Z',
  },
  {
    id: 'reg-2',
    user_id: 'user-2',
    display_name: 'Luis Gómez',
    email: 'luis@example.com',
    status: 'confirmed' as const,
    source: 'combo' as const,
    combo_id: 'combo-1',
    combo_name: 'Pack salsa',
    purchase_id: 'purchase-pair',
    created_at: '2026-09-01T15:00:00.000Z',
  },
];

describe('AdminClassRosterDialog class mode', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('lists the cancelled bookings apart, without who booked again', async () => {
    const student = (id: string, status: string, extra = {}) => ({
      id: `${id}-${status}`,
      user_id: id,
      user_full_name: id,
      user_email: `${id.toLowerCase()}@example.com`,
      status,
      created_at: '',
      ...extra,
    });
    const cancelledAt = { cancelled_at: '2026-12-17T13:05:00Z' };

    vi.spyOn(DansshipAPI.bookingsAdmin, 'getAdminClassRoster').mockResolvedValue({
      ok: true,
      data: {
        class_id: 'class-1',
        capacity: 1,
        enrolled: [
          student('Ana', 'active'),
          student('Ana', 'cancelled', cancelledAt),
          student('Luz', 'cancelled', cancelledAt),
          student('Eva', 'cancelled', cancelledAt),
        ],
      },
    } as never);
    render(<AdminClassRosterDialog kind='class' id='class-1' title='Pole' open onOpenChange={() => undefined} />);

    expect(await screen.findByText('Estudiantes (1/1)')).toBeInTheDocument();
    const cancelled = within(screen.getByRole('region', { name: 'Reservas canceladas (2)' }));
    // Phone cards and desktop table render the same person once each.
    expect(cancelled.getAllByText('Luz')).toHaveLength(2);
    expect(cancelled.getAllByText('eva@example.com')).toHaveLength(2);
    expect(cancelled.queryByText('Ana')).not.toBeInTheDocument();
    expect(screen.getAllByText('ana@example.com')).toHaveLength(2);
    expect(screen.queryByText('Registrar asistencia retroactiva')).not.toBeInTheDocument();
  });
});

describe('AdminClassRosterDialog event mode', () => {
  beforeEach(() => {
    vi.spyOn(DansshipAPI.eventosAdmin, 'listRoster').mockResolvedValue({
      ok: true,
      data: pairRoster,
    } as never);
    vi.spyOn(DansshipAPI.bookingsAdmin, 'getAdminClassRoster');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows pair members together with combo origin and no class attendance controls', async () => {
    render(<AdminClassRosterDialog kind='event' id='event-1' title='Salsa 1' open onOpenChange={() => undefined} />);

    await waitFor(() => {
      expect(screen.getAllByText('Ana Pérez')).toHaveLength(2);
    });

    expect(screen.getAllByText('Luis Gómez')).toHaveLength(2);
    expect(screen.getAllByText('Pareja')).toHaveLength(2);
    expect(screen.getAllByText(/Combo: Pack salsa/)).toHaveLength(2);
    expect(screen.queryByText('Asistió')).not.toBeInTheDocument();
    expect(DansshipAPI.bookingsAdmin.getAdminClassRoster).not.toHaveBeenCalled();
  });
});
