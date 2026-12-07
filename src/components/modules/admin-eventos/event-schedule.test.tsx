import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EventSchedulePanel } from './event-schedule-panel';
import { EventScheduleTablet } from './event-schedule-tablet';
import { EventWorkspace } from './event-workspace';

import { artistTypeAdmin } from '@components/modules/event-participation/participation.fixtures';
import { DansshipAPI, type EventAdmin, type EventSchedule, type ScheduleAct } from '@core/api';
import '@core/i18n';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));

vi.mock('sonner', () => ({ toast }));
vi.mock('./event-info-form', () => ({ EventInfoForm: () => <p>Formulario de información</p> }));
vi.mock('@contexts', async importOriginal => ({
  ...(await importOriginal<typeof import('@contexts')>()),
  useOrPermissions: () => true,
}));

const ok = <T,>(data: T) => ({ ok: true, data, status: 200, error: null }) as never;

function act(id: string, overrides: Partial<ScheduleAct> = {}): ScheduleAct {
  return {
    act_id: id,
    signup_id: `signup-${id}`,
    participant_type_name: 'Artistas',
    title: `Baile ${id}`,
    performer_name: `Artista ${id}`,
    signer_name: `Artista ${id}`,
    members: [],
    status: 'approved',
    on_stage: true,
    has_track: true,
    list_answers: [],
    answers: [
      { key: 'kind', label: 'Tipo de presentación', kind: 'single_choice', value: 'Baile', admin_copy: null },
      { key: 'announcement', label: 'Mensaje', kind: 'long_text', value: 'Hola', admin_copy: 'Hola a todas' },
    ],
    ...overrides,
  };
}

const schedule: EventSchedule = {
  event_id: 'event-1',
  published: false,
  published_at: null,
  updated_at: null,
  items: [
    { id: 'i1', kind: 'break', position: null, title: 'Bienvenida', approx_time: '15:30:00', act: null },
    { id: 'i2', kind: 'act', position: 1, title: null, approx_time: null, act: act('a', { has_track: false }) },
    {
      id: 'i3',
      kind: 'act',
      position: null,
      title: null,
      approx_time: null,
      act: act('b', { on_stage: false, status: 'not_approved' }),
    },
    {
      id: 'i4',
      kind: 'act',
      position: 2,
      title: null,
      approx_time: null,
      act: act('c', { members: [{ name: 'Sofía', is_minor: true }] }),
    },
  ],
  unplaced: [act('d')],
  warnings: [{ code: 'act_not_approved', item_ids: ['i3'], positions: [], person_name: null, act_title: 'Baile b' }],
  counts: { acts: 2, breaks: 1, without_track: 1 },
};

const event = {
  id: 'event-1',
  slug: 'clausura',
  name: 'Clausura',
  capacity: 100,
  status: 'draft',
  configuration_model: 'participant_types',
  visibility: 'public',
  starts_at: '2026-12-12T20:30:00Z',
} as EventAdmin;

function inRouter(node: React.ReactNode, path = '/admin/eventos/event-1') {
  return render(<MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>);
}

function panel() {
  return inRouter(
    <EventSchedulePanel
      eventId='event-1'
      eventName='Clausura'
      eventSlug='clausura'
      eventStartsAt={event.starts_at}
      active
    />,
  );
}

describe('Cronograma', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.spyOn(DansshipAPI.participationAdmin, 'getSchedule').mockResolvedValue(ok(schedule));
    vi.spyOn(DansshipAPI.eventosAdmin, 'getEvent').mockResolvedValue(ok(event));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('adds the tab only while a type allows acts', async () => {
    vi.spyOn(DansshipAPI.participationAdmin, 'listTypes').mockResolvedValue(
      ok([{ ...artistTypeAdmin, allows_multiple_acts: true }]),
    );
    vi.spyOn(DansshipAPI.participationAdmin, 'listPeople').mockResolvedValue(
      ok({ filters: [], columns: [], rows: [] }),
    );
    vi.spyOn(DansshipAPI.eventosAdmin, 'listPriceConditions').mockResolvedValue(ok([]));

    inRouter(<EventWorkspace event={event} />, '/admin/eventos/event-1?tab=schedule');

    expect(await screen.findByRole('tab', { name: 'Cronograma' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('Orden de la muestra')).toBeVisible();
  });

  it('shows positions, the act no longer approved and the warnings from the API', async () => {
    panel();

    const order = await screen.findByRole('region', { name: 'Orden de la muestra' });
    const rows = within(order).getAllByRole('listitem');

    expect(rows).toHaveLength(4);
    expect(within(rows[1]).getByText('Puesto 1')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Sin pista')).toBeVisible();
    expect(within(rows[2]).getByText('Ya no está aprobado')).toBeVisible();
    expect(within(rows[3]).getByText('Puesto 2')).toBeInTheDocument();
    expect(within(rows[3]).getByText('Artista c · 1 integrante')).toBeVisible();
    expect(screen.getByText(/«Baile b» ya no está aprobado/)).toBeVisible();
    expect(screen.getByText('2 números y 1 fila sin número · 1 sin pista')).toBeVisible();
    expect(screen.getByText('Sin ubicar · 1')).toBeVisible();
  });

  it('adds an act at the end, previews its position and saves the new order', async () => {
    const save = vi
      .spyOn(DansshipAPI.participationAdmin, 'saveSchedule')
      .mockResolvedValue(ok({ ...schedule, warnings: [] }));
    panel();

    fireEvent.click(await screen.findByRole('button', { name: 'Agregar al final' }));

    expect(screen.getByText('Cambios sin guardar')).toBeVisible();
    expect(screen.getByText('Puesto 3')).toBeInTheDocument();
    expect(screen.getByText('Guarda para revisar los avisos con el nuevo orden.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Copiar para redes' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Subir «Baile d»' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() =>
      expect(save).toHaveBeenCalledWith('event-1', {
        items: [
          { title: 'Bienvenida', approx_time: '15:30' },
          { act_id: 'a', approx_time: null },
          { act_id: 'b', approx_time: null },
          { act_id: 'd', approx_time: null },
          { act_id: 'c', approx_time: null },
        ],
      }),
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Cronograma guardado.'));
  });

  it('refuses a row without a title before calling the API', async () => {
    const save = vi.spyOn(DansshipAPI.participationAdmin, 'saveSchedule');
    panel();

    fireEvent.click(await screen.findByRole('button', { name: 'Agregar fila' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Escribe el título de la fila sin número.'));
    expect(save).not.toHaveBeenCalled();
  });

  it('saves unsaved changes before publishing', async () => {
    const save = vi.spyOn(DansshipAPI.participationAdmin, 'saveSchedule').mockResolvedValue(ok(schedule));
    const publish = vi
      .spyOn(DansshipAPI.participationAdmin, 'setSchedulePublished')
      .mockResolvedValue(ok({ ...schedule, published: true }));
    panel();

    fireEvent.click(await screen.findByRole('button', { name: 'Quitar «Baile b» del cronograma' }));
    fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    await waitFor(() => expect(publish).toHaveBeenCalledWith('event-1', true));
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.invocationCallOrder[0]).toBeLessThan(publish.mock.invocationCallOrder[0]);
    expect(await screen.findByRole('button', { name: 'Despublicar' })).toBeVisible();
  });

  it('says publishing failed, not saving, when only the publish fails', async () => {
    vi.spyOn(DansshipAPI.participationAdmin, 'setSchedulePublished').mockResolvedValue({
      ok: false,
      data: null,
      status: 500,
      error: new Error('down'),
    } as never);
    panel();

    fireEvent.click(await screen.findByRole('button', { name: 'Publicar' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('No pudimos cambiar la publicación del cronograma.'));
  });

  it('copies the numbers for social media, without times nor rows that are not acts', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);

    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    panel();

    fireEvent.click(await screen.findByRole('button', { name: 'Copiar para redes' }));

    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        'Clausura · sábado 12 de diciembre\n1. Baile a · Artista a\n2. Baile c · Artista c',
      ),
    );
    expect(screen.getByText('Copiamos este texto')).toBeVisible();
  });
});

describe('Cronograma en la tablet', () => {
  beforeEach(() => {
    vi.spyOn(DansshipAPI.participationAdmin, 'getSchedule').mockResolvedValue(ok(schedule));
    vi.spyOn(DansshipAPI.eventosAdmin, 'getEvent').mockResolvedValue(ok(event));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('walks the rows on stage with every answer, skipping acts no longer approved', async () => {
    const request = vi.fn().mockResolvedValue({ release: vi.fn().mockResolvedValue(undefined) });

    vi.stubGlobal('navigator', { ...navigator, wakeLock: { request } });
    inRouter(<EventScheduleTablet eventId='event-1' />);

    const stage = await screen.findByRole('region', { name: 'En escena' });

    expect(within(stage).getByRole('heading', { name: 'Bienvenida' })).toBeVisible();
    expect(screen.getByText('Cronograma · 1 de 3')).toBeVisible();
    expect(within(stage).getByText('3:30 p. m.')).toBeVisible();
    expect(request).toHaveBeenCalledWith('screen');

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(within(stage).getByRole('heading', { name: 'Baile a' })).toBeVisible();
    expect(within(stage).getAllByText('Sin pista').length).toBeGreaterThan(0);
    expect(within(stage).getByText('Hola a todas')).toBeVisible();
    expect(within(stage).getByText('Baile c')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(within(stage).getByText('Sofía')).toBeVisible();
    expect(within(stage).getByText('Es la última fila del cronograma.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
    expect(screen.queryByText('Baile b')).toBeNull();
    expect(window.localStorage.getItem('dansship.schedule-stage.event-1')).toBe('i4');
  });

  it('keeps the row on stage by its id, and a failed load does not forget it', async () => {
    window.localStorage.setItem('dansship.schedule-stage.event-1', 'i4');
    const { unmount } = inRouter(<EventScheduleTablet eventId='event-1' />);

    expect(await screen.findByText('Cronograma · 3 de 3')).toBeVisible();
    unmount();

    vi.spyOn(DansshipAPI.participationAdmin, 'getSchedule').mockResolvedValue({
      ok: false,
      data: null,
      status: 500,
      error: new Error('down'),
    } as never);
    inRouter(<EventScheduleTablet eventId='event-1' />);

    expect(await screen.findByText('No pudimos cargar el cronograma.')).toBeVisible();
    expect(window.localStorage.getItem('dansship.schedule-stage.event-1')).toBe('i4');
  });

  it('puts a row on stage from the list', async () => {
    inRouter(<EventScheduleTablet eventId='event-1' />);

    fireEvent.click(await screen.findByRole('button', { name: 'Lista' }));
    fireEvent.click(within(screen.getByRole('region', { name: 'Cronograma completo' })).getByText('Baile c'));

    expect(screen.getByText('Cronograma · 3 de 3')).toBeVisible();
    expect(screen.getByRole('button', { name: 'En escena' })).toHaveAttribute('aria-pressed', 'true');
  });
});
