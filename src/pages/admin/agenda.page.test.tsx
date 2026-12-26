import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SecureAdminAgendaConflictsPage } from './agenda-conflicts.page';
import { SecureAdminAgendaPage } from './agenda.page';

import { DansshipAPI, type AgendaEvent } from '@core/api';
import '@core/i18n';

vi.mock('@contexts', async importOriginal => ({
  ...(await importOriginal<typeof import('@contexts')>()),
  SecurityGuard: (Component: unknown) => Component,
}));

const start = new Date();
start.setHours(18, 0, 0, 0);
const end = new Date(start.getTime() + 60 * 60 * 1000);

function occupancy(overrides: Partial<AgendaEvent>): AgendaEvent {
  return {
    event_type: 'studio_class',
    source_id: 'class-1',
    room_id: 'room-1',
    start_time: start.toISOString(),
    end_time: end.toISOString(),
    status: 'published',
    metadata: {},
    ...overrides,
  } as AgendaEvent;
}

function renderPage(page: 'agenda' | 'conflicts', events: Array<AgendaEvent>) {
  vi.spyOn(DansshipAPI.schedulesAdmin, 'getAgendaEvents').mockResolvedValue({ ok: true, data: events } as never);
  vi.spyOn(DansshipAPI.studioRental, 'getRooms').mockResolvedValue({
    ok: true,
    data: [{ id: 'room-1', name: 'Sala Principal' }],
  } as never);
  render(
    <MemoryRouter>{page === 'agenda' ? <SecureAdminAgendaPage /> : <SecureAdminAgendaConflictsPage />}</MemoryRouter>,
  );
}

describe('Admin agenda copy', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows the event type and status in Spanish, also when the event has no title', async () => {
    renderPage('agenda', [occupancy({})]);

    expect(await screen.findByRole('heading', { name: 'Agenda unificada' })).toBeInTheDocument();
    const detail = (await screen.findByRole('heading', { name: 'Detalle' })).parentElement as HTMLElement;
    expect(await within(detail).findByText('Publicado', { exact: false })).toBeInTheDocument();
    expect(screen.queryByText('studio class')).not.toBeInTheDocument();
    expect(screen.queryByText(/published/)).not.toBeInTheDocument();
  });

  it('keeps a status the UI does not know as the API sends it', async () => {
    renderPage('agenda', [occupancy({ status: 'something_new' })]);

    expect(await screen.findByText(/something_new/)).toBeInTheDocument();
  });

  it('shows a conflict with its severity and both uses in Spanish', async () => {
    renderPage('conflicts', [
      occupancy({}),
      occupancy({ event_type: 'space_rental_external', source_id: 'rental-1', status: 'confirmed' }),
    ]);

    expect(await screen.findByRole('heading', { name: 'Cruces de horario' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /(Alta|Media|Baja) · Abierto/ })).toBeInTheDocument();
    expect(screen.getByText('Clase de estudio')).toBeInTheDocument();
    expect(screen.getByText('Renta externa')).toBeInTheDocument();
  });
});
