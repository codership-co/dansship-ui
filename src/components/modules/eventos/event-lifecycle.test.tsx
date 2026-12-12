import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CollaboratorEvent } from './collaborator-event';
import { EventoLanding } from './evento-landing';
import { EventosSection } from './eventos-section';

import { landingType } from '@components/modules/event-participation/participation.fixtures';
import {
  DansshipAPI,
  type CollaboratorEventSummary,
  type CollaboratorPaymentItem,
  type EventCatalogCard,
  type EventLanding,
} from '@core/api';
import '@core/i18n';

vi.mock('@contexts', () => ({
  useAuth: () => ({ isAuthenticated: true, ready: true }),
  useOrPermissions: () => false,
}));

const ok = <T,>(data: T) => ({ ok: true, data, status: 200, error: null }) as never;

const card: EventCatalogCard = {
  kind: 'event',
  id: 'event-1',
  slug: 'taller',
  name: 'Taller de tacones',
  image_url: null,
  date_label: '18 dic',
  instructor_label: 'Carolina',
  room_label: 'Salón B',
  price_from: 60000,
  priced_per_pair: false,
  remaining: 4,
  capacity: 10,
  sold_out: false,
  phase: 'published',
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderSection(section: 'upcoming' | 'past', items: Array<EventCatalogCard>) {
  const list = vi.spyOn(DansshipAPI.eventos, 'listCatalogPage').mockResolvedValue(ok({ items, total: items.length }));

  const view = render(
    <MemoryRouter>
      <EventosSection section={section} />
    </MemoryRouter>,
  );

  return { list, view };
}

describe('EventosSection', () => {
  it('asks the API for its own section and keeps prices only on open events', async () => {
    const { list } = renderSection('upcoming', [
      card,
      { ...card, id: 'event-2', name: 'Pole Flow', phase: 'cancelled' },
    ]);

    expect(await screen.findByText('Cancelado')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Próximos eventos' })).toBeVisible();
    expect(screen.getAllByText(/Desde/)).toHaveLength(1);
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ section: 'upcoming', offset: 0 }));
    expect(screen.getByText('Disponible')).toBeVisible();
  });

  it('says closed, and keeps the price, when no participant type is open', async () => {
    renderSection('upcoming', [{ ...card, remaining: 3, capacity: 100, signups_closed: true }]);

    expect(await screen.findByText('Cerrado')).toBeVisible();
    expect(screen.queryByText('Disponible')).toBeNull();
    expect(screen.getByText(/Desde/)).toBeVisible();
  });

  it('hides past events while there are none, and says so when nothing is coming', async () => {
    const past = renderSection('past', []);

    await waitFor(() => expect(past.list).toHaveBeenCalled());
    expect(past.view.container).toBeEmptyDOMElement();
    cleanup();
    renderSection('upcoming', []);

    expect(await screen.findByText(/Aún no hay eventos próximos/)).toBeVisible();
  });
});

describe('EventoLanding of a closed event', () => {
  const landing = {
    kind: 'event',
    slug: 'taller',
    name: 'Taller de tacones',
    phase: 'finished',
    price_rows: [{ label: 'General', price: 60000 }],
    components: [],
    participation: { types: [landingType()] },
  } as unknown as EventLanding;

  function renderLanding(overrides: Partial<EventLanding>) {
    vi.spyOn(DansshipAPI.eventos, 'getBySlug').mockResolvedValue(ok({ ...landing, ...overrides }));
    render(
      <MemoryRouter>
        <EventoLanding slug='taller' preview={false} />
      </MemoryRouter>,
    );
  }

  it('finished: thanks, without prices nor signup', async () => {
    renderLanding({});

    expect(await screen.findByText('Este evento ya pasó')).toBeVisible();
    expect(screen.getByText('Finalizado')).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(/60\.000/)).toBeNull();
  });

  it('cancelled: shows the message, and the refund only to who paid', async () => {
    renderLanding({ phase: 'cancelled', cancellation_message: 'Tuvimos un imprevisto.', viewer_refund_due: true });

    expect(await screen.findByText('Este evento se canceló')).toBeVisible();
    expect(screen.getByText('Tuvimos un imprevisto.')).toBeVisible();
    expect(screen.getByText(/te devolveremos el total/)).toBeVisible();
    cleanup();
    renderLanding({ phase: 'cancelled', viewer_refund_due: false });

    await screen.findByText('Este evento se canceló');
    expect(screen.queryByText(/te devolveremos el total/)).toBeNull();
  });
});

describe('CollaboratorEvent of a cancelled event', () => {
  it('says what to return and takes nobody else', async () => {
    const event = {
      id: 'event-1',
      name: 'Taller de tacones',
      starts_at: '2026-12-18T23:00:00Z',
      phase: 'cancelled',
      payment_qr_url: null,
    } as CollaboratorEventSummary;
    const payment = {
      id: 'pay-1',
      purchase_id: 'purchase-1',
      payer_email: 'camila@example.com',
      payer_display_name: 'Camila',
      amount: 60000,
      status: 'approved',
      created_at: '2026-12-01T15:00:00Z',
      proof_uploaded_at: null,
      proof_view_url: null,
      refunded_outside: false,
      refund_due: true,
    } as CollaboratorPaymentItem;

    render(
      <MemoryRouter>
        <CollaboratorEvent
          event={event}
          roster={[]}
          payments={[payment, { ...payment, id: 'pay-2', refund_due: false, refunded_outside: true }]}
          onRegistered={vi.fn()}
          onReviewed={vi.fn()}
          onQrSaved={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Este evento se canceló.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Registrar' })).toBeNull();
    expect(screen.getByText(/Devuelve a cada persona/)).toBeVisible();
    screen.getByRole('button', { name: /^Pagos/ }).click();
    expect(await screen.findByText('Por devolver')).toBeVisible();
    expect(screen.getByText('Devuelto')).toBeVisible();
  });
});
