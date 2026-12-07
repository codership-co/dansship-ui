import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EventSchedulePanel } from './event-schedule-panel';
import { EventScheduleTablet } from './event-schedule-tablet';
import { EventWorkspace } from './event-workspace';

import { artistTypeAdmin } from '@components/modules/event-participation/participation.fixtures';
import {
  DansshipAPI,
  DansshipAPIError,
  type EventAdmin,
  type EventSchedule,
  type ScheduleAct,
  type ScheduleStage,
} from '@core/api';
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

const PENDING = { status: 'pending', changed_at: null, changed_by_name: null } as const;

function progressOf(items: EventSchedule['items'], onStage: string | null = null, next: string | null = null) {
  return {
    event_id: 'event-1',
    updated_at: null,
    on_stage_item_id: onStage,
    next_item_id: next,
    items: items.map(item => ({ item_id: item.id, walked: !item.act || item.act.on_stage, stage: item.stage })),
    counts: { done: 0, skipped: 0, total: items.filter(item => !item.act || item.act.on_stage).length },
  };
}

const scheduleBase: Omit<EventSchedule, 'progress'> = {
  event_id: 'event-1',
  published: false,
  published_at: null,
  updated_at: null,
  items: [
    {
      id: 'i1',
      kind: 'break',
      position: null,
      title: 'Bienvenida',
      approx_time: '15:30:00',
      act: null,
      stage: PENDING,
    },
    {
      id: 'i2',
      kind: 'act',
      position: 1,
      title: null,
      approx_time: null,
      act: act('a', { has_track: false }),
      stage: PENDING,
    },
    {
      id: 'i3',
      kind: 'act',
      position: null,
      title: null,
      approx_time: null,
      act: act('b', { on_stage: false, status: 'not_approved' }),
      stage: PENDING,
    },
    {
      id: 'i4',
      kind: 'act',
      position: 2,
      title: null,
      approx_time: null,
      act: act('c', { members: [{ name: 'Sofía', is_minor: true }] }),
      stage: PENDING,
    },
  ],
  unplaced: [act('d')],
  warnings: [{ code: 'act_not_approved', item_ids: ['i3'], positions: [], person_name: null, act_title: 'Baile b' }],
  counts: { acts: 2, breaks: 1, without_track: 1 },
};

const schedule: EventSchedule = { ...scheduleBase, progress: progressOf(scheduleBase.items) };

const DONE_AT: ScheduleStage = { status: 'done', changed_at: '2026-12-12T20:31:00Z', changed_by_name: 'Laura' };
const ON_STAGE: ScheduleStage = { status: 'on_stage', changed_at: '2026-12-12T20:31:00Z', changed_by_name: 'Laura' };

/** The schedule with these rows' stages, the row on stage and what follows (as the API computes them). */
function staged(stages: Record<string, ScheduleStage>, onStage: string | null, next: string | null): EventSchedule {
  const items = scheduleBase.items.map(item => ({ ...item, stage: stages[item.id] ?? PENDING }));
  const progress = progressOf(items, onStage, next);
  const walked = progress.items.filter(item => item.walked);

  progress.counts = {
    done: walked.filter(item => item.stage.status === 'done').length,
    skipped: walked.filter(item => item.stage.status === 'skipped').length,
    total: walked.length,
  };

  return { ...scheduleBase, items, progress };
}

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

  it('hides the event lifecycle note in Cronograma only', async () => {
    vi.spyOn(DansshipAPI.participationAdmin, 'listTypes').mockResolvedValue(
      ok([{ ...artistTypeAdmin, allows_multiple_acts: true }]),
    );
    vi.spyOn(DansshipAPI.participationAdmin, 'listPeople').mockResolvedValue(
      ok({ filters: [], columns: [], rows: [] }),
    );
    vi.spyOn(DansshipAPI.eventosAdmin, 'listPriceConditions').mockResolvedValue(ok([]));
    const locked = { ...event, status: 'published', phase: 'published', can_unpublish: false } as EventAdmin;

    inRouter(<EventWorkspace event={locked} />, '/admin/eventos/event-1?tab=schedule');

    expect(await screen.findByText('Orden de la muestra')).toBeVisible();
    expect(screen.queryByText(/No puedes pasarlo a Borrador/)).toBeNull();

    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Información' }));

    expect(await screen.findByText(/No puedes pasarlo a Borrador/)).toBeVisible();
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
          { id: 'i1', title: 'Bienvenida', approx_time: '15:30' },
          { act_id: 'a', approx_time: null },
          { act_id: 'b', approx_time: null },
          { act_id: 'd', approx_time: null },
          { act_id: 'c', approx_time: null },
        ],
      }),
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Cronograma guardado.'));
  });

  it('shows where the show is and each row state, from the saved progress', async () => {
    vi.spyOn(DansshipAPI.participationAdmin, 'getSchedule').mockResolvedValue(
      ok(staged({ i1: DONE_AT, i2: ON_STAGE }, 'i2', 'i4')),
    );
    panel();

    const card = await screen.findByRole('region', { name: 'En dónde vamos' });

    expect(within(card).getByText('En escena: Baile a')).toBeVisible();
    expect(within(card).getByText('1 de 3 filas completadas')).toBeVisible();
    expect(screen.getByText(/^Completada · 3:31/)).toHaveAttribute('title', 'Marcó Laura');
    expect(screen.getByText(/^En escena · /)).toBeInTheDocument();
  });

  it('resets the progress from the tab after confirming', async () => {
    vi.spyOn(DansshipAPI.participationAdmin, 'getSchedule').mockResolvedValue(
      ok(staged({ i1: DONE_AT, i2: ON_STAGE }, 'i2', 'i4')),
    );
    const reset = vi
      .spyOn(DansshipAPI.participationAdmin, 'resetScheduleProgress')
      .mockResolvedValue(ok(staged({}, null, 'i1').progress));

    panel();

    const card = await screen.findByRole('region', { name: 'En dónde vamos' });

    fireEvent.click(within(card).getByRole('button', { name: 'Reiniciar' }));
    expect(reset).not.toHaveBeenCalled();
    fireEvent.click(within(card).getAllByRole('button', { name: 'Reiniciar' })[1]);

    await waitFor(() => expect(reset).toHaveBeenCalledWith('event-1'));
    expect(await within(card).findByText('La muestra no ha empezado.')).toBeVisible();
    expect(within(card).getByRole('button', { name: 'Reiniciar' })).toBeDisabled();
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
  const started = staged({ i1: ON_STAGE }, 'i1', 'i2');

  beforeEach(() => {
    vi.spyOn(DansshipAPI.participationAdmin, 'getSchedule').mockResolvedValue(ok(started));
    vi.spyOn(DansshipAPI.eventosAdmin, 'getEvent').mockResolvedValue(ok(event));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows the saved row on stage and moves the show with «Siguiente»', async () => {
    const request = vi.fn().mockResolvedValue({ release: vi.fn().mockResolvedValue(undefined) });
    const after = staged({ i1: DONE_AT, i2: ON_STAGE }, 'i2', 'i4');
    const move = vi.spyOn(DansshipAPI.participationAdmin, 'moveScheduleProgress').mockResolvedValue(ok(after.progress));

    vi.stubGlobal('navigator', { ...navigator, wakeLock: { request } });
    inRouter(<EventScheduleTablet eventId='event-1' />);

    const stage = await screen.findByRole('region', { name: 'En escena' });

    expect(within(stage).getByRole('heading', { name: 'Bienvenida' })).toBeVisible();
    expect(screen.getByText('Cronograma · 1 de 3')).toBeVisible();
    expect(within(stage).getByText('3:30 p. m.')).toBeVisible();
    expect(request).toHaveBeenCalledWith('screen');

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));

    await waitFor(() => expect(within(stage).getByRole('heading', { name: 'Baile a' })).toBeVisible());
    expect(move).toHaveBeenCalledWith('event-1', { action: 'next', expected_item_id: 'i1', item_id: null });
    expect(within(stage).getAllByText('Sin pista').length).toBeGreaterThan(0);
    expect(within(stage).getByText('Hola a todas')).toBeVisible();
    expect(within(stage).getByText('Baile c')).toBeVisible();
    expect(screen.getByText('Cronograma · 2 de 3')).toBeVisible();
    expect(screen.queryByText('Baile b')).toBeNull();
  });

  it('skips the row on stage and marks it in the list', async () => {
    const after = staged({ i1: { ...DONE_AT, status: 'skipped' }, i2: ON_STAGE }, 'i2', 'i4');
    const move = vi.spyOn(DansshipAPI.participationAdmin, 'moveScheduleProgress').mockResolvedValue(ok(after.progress));

    inRouter(<EventScheduleTablet eventId='event-1' />);
    fireEvent.click(await screen.findByRole('button', { name: 'Saltar' }));

    await waitFor(() => expect(move).toHaveBeenCalledWith('event-1', expect.objectContaining({ action: 'skip' })));
    const list = screen.getByRole('region', { name: 'Cronograma completo' });

    await waitFor(() => expect(within(list).getByText(/Saltada · /)).toBeInTheDocument());
  });

  it('starts the show with «Empezar» when nothing is on stage yet', async () => {
    vi.spyOn(DansshipAPI.participationAdmin, 'getSchedule').mockResolvedValue(ok(staged({}, null, 'i1')));
    const move = vi
      .spyOn(DansshipAPI.participationAdmin, 'moveScheduleProgress')
      .mockResolvedValue(ok(started.progress));

    inRouter(<EventScheduleTablet eventId='event-1' />);

    expect(await screen.findByText(/La muestra no ha empezado/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Saltar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Empezar' }));

    await waitFor(() =>
      expect(move).toHaveBeenCalledWith('event-1', { action: 'next', expected_item_id: null, item_id: null }),
    );
    expect(await screen.findByText('Cronograma · 1 de 3')).toBeVisible();
  });

  it('tells the admin when another admin moved the show first, and shows where it is', async () => {
    const elsewhere = staged({ i1: DONE_AT, i2: ON_STAGE }, 'i2', 'i4');

    vi.spyOn(DansshipAPI.participationAdmin, 'moveScheduleProgress').mockResolvedValue({
      ok: false,
      data: null,
      status: 409,
      error: new DansshipAPIError({ error_code: 'EVENT_SCHEDULE_PROGRESS_CHANGED' } as never, 409),
    } as never);
    const refresh = vi
      .spyOn(DansshipAPI.participationAdmin, 'getScheduleProgress')
      .mockResolvedValue(ok(elsewhere.progress));

    inRouter(<EventScheduleTablet eventId='event-1' />);
    fireEvent.click(await screen.findByRole('button', { name: 'Siguiente' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Alguien más movió el avance. Ya te mostramos en dónde va.'),
    );
    expect(refresh).toHaveBeenCalled();
    expect(await screen.findByText('Cronograma · 2 de 3')).toBeVisible();
  });

  it('puts a touched row on stage, a skipped one too', async () => {
    const move = vi
      .spyOn(DansshipAPI.participationAdmin, 'moveScheduleProgress')
      .mockResolvedValue(ok(staged({ i4: ON_STAGE }, 'i4', 'i2').progress));

    inRouter(<EventScheduleTablet eventId='event-1' />);
    fireEvent.click(await screen.findByRole('button', { name: 'Lista' }));
    fireEvent.click(within(screen.getByRole('region', { name: 'Cronograma completo' })).getByText('Baile c'));

    await waitFor(() =>
      expect(move).toHaveBeenCalledWith('event-1', { action: 'go', expected_item_id: 'i1', item_id: 'i4' }),
    );
    expect(await screen.findByText('Cronograma · 3 de 3')).toBeVisible();
    expect(screen.getByRole('button', { name: 'En escena' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('resets the progress only after confirming', async () => {
    const reset = vi
      .spyOn(DansshipAPI.participationAdmin, 'resetScheduleProgress')
      .mockResolvedValue(ok(staged({}, null, 'i1').progress));

    inRouter(<EventScheduleTablet eventId='event-1' />);
    fireEvent.click(await screen.findByRole('button', { name: 'Lista' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar el avance' }));

    expect(reset).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }));

    await waitFor(() => expect(reset).toHaveBeenCalledWith('event-1'));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Avance reiniciado. La muestra empieza desde la primera fila.'),
    );
  });

  it('polls where the show is and reloads the order when it changed elsewhere', async () => {
    const poll = vi
      .spyOn(DansshipAPI.participationAdmin, 'getScheduleProgress')
      .mockResolvedValue(ok({ ...started.progress, updated_at: '2026-12-12T21:00:00Z' }));

    vi.useFakeTimers({ shouldAdvanceTime: true });
    inRouter(<EventScheduleTablet eventId='event-1' />);
    await screen.findByText('Cronograma · 1 de 3');

    expect(poll).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(10_000);

    await waitFor(() => expect(poll).toHaveBeenCalledWith('event-1'));
    await waitFor(() => expect(DansshipAPI.participationAdmin.getSchedule).toHaveBeenCalledTimes(2));
  });

  it('drops from the list an act that stopped being approved during the show', async () => {
    const progress = {
      ...started.progress,
      items: started.progress.items.map(item => (item.item_id === 'i2' ? { ...item, walked: false } : item)),
    };

    vi.spyOn(DansshipAPI.participationAdmin, 'getScheduleProgress').mockResolvedValue(ok(progress));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    inRouter(<EventScheduleTablet eventId='event-1' />);
    fireEvent.click(await screen.findByRole('button', { name: 'Lista' }));
    const list = screen.getByRole('region', { name: 'Cronograma completo' });

    expect(within(list).getByText('Baile a')).toBeInTheDocument();

    await vi.advanceTimersByTimeAsync(10_000);

    await waitFor(() => expect(within(list).queryByText('Baile a')).toBeNull());
    expect(DansshipAPI.participationAdmin.getSchedule).toHaveBeenCalledTimes(1);
  });

  it('is drawn on the page body, above the app header, with a way out', async () => {
    const { container } = inRouter(<EventScheduleTablet eventId='event-1' />);

    const exit = await screen.findByRole('link', { name: '← Salir' });

    expect(exit).toHaveAttribute('href', '/admin/eventos/event-1?tab=schedule');
    expect(container.contains(exit)).toBe(false);
  });
});
