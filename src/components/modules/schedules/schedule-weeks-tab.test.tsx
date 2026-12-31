import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ScheduleWeeksTab } from './schedule-weeks-tab';

import { DansshipAPI, DansshipAPIError, type ScheduleWeek } from '@core/api';
import '@core/i18n';

vi.mock('@contexts', async () => ({
  ...(await vi.importActual<typeof import('@contexts')>('@contexts')),
  useOrPermissions: () => true,
}));

const ok = (data: unknown) => ({ ok: true, data, error: null }) as never;
const failure = (code: string) =>
  ({
    ok: false,
    data: null,
    error: Object.assign(Object.create(DansshipAPIError.prototype), { body: { error_code: code } }),
  }) as never;

const WEEK = '2027-01-11';
const summaries = { class_definition: { id: 'def', name: 'Heels' }, room: { id: 'room', name: 'Nova' } };
const classItem = {
  id: 'class-1',
  schedule_week_id: 'week-1',
  class_definition_id: 'def',
  room_id: 'room',
  instructor_id: null,
  start_time: new Date('2027-01-12T18:30:00').toISOString(),
  end_time: new Date('2027-01-12T19:30:00').toISOString(),
  capacity: 8,
  enrolled_count: 0,
  ...summaries,
};
const draft = {
  id: 'week-1',
  week_start_date: WEEK,
  status: 'draft',
  created_at: '',
  generation_source: 'automatic',
  generated_template_name: 'Horario base',
  generated_at: '2027-01-04T11:00:00Z',
  classes: [classItem],
  pending_classes: [{ ...classItem, id: 'pending-1', instructor_id: 'gone', reason: 'room_rented' }],
} as unknown as ScheduleWeek;

const catalog = {
  rooms: [{ id: 'room', name: 'Nova', capacity: 12, is_active: true, created_at: '' }],
  classes: [{ id: 'def', name: 'Heels', duration_minutes: 60, max_participants: 8, is_active: true }],
  instructors: [],
} as never as Pick<Parameters<typeof ScheduleWeeksTab>[0], 'rooms' | 'classes' | 'instructors'>;

async function renderTab(week: ScheduleWeek | null, isPhone = false) {
  vi.spyOn(DansshipAPI.schedulesAdmin, 'getWeeks').mockResolvedValue(ok(week ? [week] : []));
  vi.spyOn(DansshipAPI.schedulesAdmin, 'getWeekDetail').mockResolvedValue(ok(week));
  render(<ScheduleWeeksTab {...catalog} isPhone={isPhone} week={WEEK} onWeekChange={vi.fn()} />);
  await act(async () => undefined);
  await act(async () => undefined);
}

describe('ScheduleWeeksTab', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-06T17:00:00Z') });
    vi.spyOn(DansshipAPI.schedulesAdmin, 'getAgendaEvents').mockResolvedValue(ok([]));
    vi.spyOn(DansshipAPI.scheduleTemplatesAdmin, 'getSpecialDays').mockResolvedValue(
      ok([
        {
          date: WEEK,
          mode: 'holiday',
          default_mode: 'holiday',
          holiday_name: 'Día de los Reyes Magos',
          is_custom: false,
          reason: null,
        },
      ]),
    );
    vi.spyOn(DansshipAPI.scheduleTemplatesAdmin, 'list').mockResolvedValue(
      ok([
        { id: 'tpl-1', name: 'Vacaciones', is_active: false, class_count: 3, updated_at: '' },
        { id: 'tpl-2', name: 'Horario base', is_active: true, class_count: 9, updated_at: '' },
      ]),
    );
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('publishes the draft on screen and warns about what is still pending', async () => {
    const publish = vi
      .spyOn(DansshipAPI.schedulesAdmin, 'publishWeek')
      .mockResolvedValue(failure('SCHEDULE_WEEK_CHANGED'));
    await renderTab(draft);

    expect(screen.getByText('Festivo')).toBeInTheDocument();
    expect(screen.getByText(/con la plantilla «Horario base»/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar Horario' }));
    expect(screen.getByText('Queda 1 clase por resolver. No se publicará.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));

    await waitFor(() => expect(publish).toHaveBeenCalledWith('week-1', '2027-01-04T11:00:00Z'));
    // The admin sees the new draft, not the one that was replaced.
    await waitFor(() => expect(DansshipAPI.schedulesAdmin.getWeekDetail).toHaveBeenCalledTimes(2));
  });

  it('replaces a draft only after warning, with the active template chosen', async () => {
    const generate = vi.spyOn(DansshipAPI.schedulesAdmin, 'generateWeek').mockResolvedValue(ok(draft));
    await renderTab(draft);

    fireEvent.click(screen.getByRole('button', { name: 'Generar semana' }));
    expect(await screen.findByText(/ya tiene un borrador con 1 clase\./)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Reemplazar borrador' }));

    await waitFor(() =>
      expect(generate).toHaveBeenCalledWith({ week_start_date: WEEK, template_id: 'tpl-2', replace_draft: true }),
    );
  });

  it('does not ask for a replacement on an empty week, and keeps the dialog when it fails', async () => {
    const generate = vi
      .spyOn(DansshipAPI.schedulesAdmin, 'generateWeek')
      .mockResolvedValue(failure('SCHEDULE_TEMPLATE_EMPTY'));
    await renderTab(null);

    fireEvent.click(screen.getByRole('button', { name: 'Generar semana' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Generar borrador' }));

    expect(await screen.findByText(/La plantilla no tiene clases para esa semana/)).toBeInTheDocument();
    expect(generate).toHaveBeenCalledWith({ week_start_date: WEEK, template_id: 'tpl-2', replace_draft: false });
  });

  it('never offers to generate a published week', async () => {
    await renderTab({ ...draft, status: 'published', pending_classes: [] });

    expect(screen.queryByRole('button', { name: 'Generar semana' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publicar Horario' })).not.toBeInTheDocument();
  });

  it('adds a pending class from a filled form and says when the room is still busy', async () => {
    const add = vi
      .spyOn(DansshipAPI.schedulesAdmin, 'addClass')
      .mockResolvedValue(failure('AGENDA_ROOM_OCCUPANCY_CONFLICT'));
    await renderTab(draft);

    const pending = within(screen.getByRole('region', { name: '1 clase por resolver' }));
    expect(pending.getByText('La sala está ocupada por una renta.')).toBeInTheDocument();
    fireEvent.click(pending.getByRole('button', { name: 'Agregar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar Clase' }));

    expect(await screen.findByText('Conflicto de sala detectado. Elige otro horario o sala.')).toBeInTheDocument();
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({
        pending_class_id: 'pending-1',
        room_id: 'room',
        // The instructor of the template is no longer active.
        instructor_id: null,
        start_time: classItem.start_time,
      }),
    );
  });

  it('shows one day at a time on a phone, with the actions of a class in a dialog', async () => {
    await renderTab(draft, true);

    expect(screen.getByRole('button', { name: /^lunes 11 ene, 0 clases/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('Heels')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^martes 12 ene, 1 clase/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Heels/ }));

    expect(screen.getByRole('button', { name: 'Ver lista' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Agregar otra en este horario' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Editar clase' }));
    expect(await screen.findByText('Editar Clase Programada')).toBeInTheDocument();
  });
});
