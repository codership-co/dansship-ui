import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ScheduleTemplatesTab } from './schedule-templates-tab';

import { DansshipAPI } from '@core/api';
import '@core/i18n';

const ok = (data: unknown) => ({ ok: true, data, error: null }) as never;
const api = DansshipAPI.scheduleTemplatesAdmin;
const template = {
  id: 'tpl-1',
  name: 'Horario base',
  is_active: false,
  updated_at: '',
  classes: [
    {
      id: 'tc-1',
      weekday: 3,
      start_time: '18:30:00',
      end_time: '19:30:00',
      class_definition_id: 'def',
      room_id: 'nova',
      instructor_id: null,
      capacity: 8,
      class_definition: { id: 'def', name: 'Heels' },
      room: { id: 'nova', name: 'Nova' },
      instructor: null,
    },
  ],
};
const catalog = {
  // The first room of the type is not the one of the class.
  rooms: [
    { id: 'bloom', name: 'Bloom', room_type: 'Danza', capacity: 10, is_active: true, created_at: '' },
    { id: 'nova', name: 'Nova', room_type: 'Danza', capacity: 12, is_active: true, created_at: '' },
  ],
  classes: [
    {
      id: 'def',
      name: 'Heels',
      duration_minutes: 45,
      max_participants: 8,
      is_active: true,
      default_room_type: 'Danza',
    },
  ],
  instructors: [],
} as never as Omit<Parameters<typeof ScheduleTemplatesTab>[0], 'isPhone'>;

async function renderTab(url = '/') {
  render(
    <MemoryRouter initialEntries={[url]}>
      <ScheduleTemplatesTab {...catalog} isPhone={false} />
    </MemoryRouter>,
  );
  await act(async () => undefined);
}

describe('ScheduleTemplatesTab', () => {
  beforeEach(() => {
    vi.spyOn(api, 'list').mockResolvedValue(
      ok([{ id: 'tpl-1', name: 'Horario base', is_active: false, class_count: 1, updated_at: '' }]),
    );
    vi.spyOn(api, 'get').mockResolvedValue(ok(template));
    vi.spyOn(api, 'getHolidayRule').mockResolvedValue(ok({ cutoff_time: '17:30:00', first_start_time: '09:00:00' }));
    vi.spyOn(api, 'getSpecialDays').mockResolvedValue(
      ok([
        {
          date: '2099-12-25',
          mode: 'holiday',
          default_mode: 'holiday',
          holiday_name: 'Navidad',
          is_custom: false,
          reason: null,
        },
        {
          date: '2099-12-31',
          mode: 'closed',
          default_mode: 'normal',
          holiday_name: null,
          is_custom: true,
          reason: 'Fin de año',
        },
      ]),
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('warns when no template is active, and creates one by name', async () => {
    const create = vi.spyOn(api, 'create').mockResolvedValue(ok(template));
    await renderTab();

    expect(screen.getByText(/No hay una plantilla activa/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Nueva plantilla' }));
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe un nombre.');

    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: '  Horario base ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
    await waitFor(() => expect(create).toHaveBeenCalledWith('Horario base'));
    // The new template opens to add its classes.
    expect(await screen.findByRole('button', { name: 'Volver a plantillas' })).toBeInTheDocument();
  });

  it('deletes a template only after confirming', async () => {
    const remove = vi.spyOn(api, 'remove').mockResolvedValue(ok(null));
    await renderTab();

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith('tpl-1'));
  });

  it('only lets the dates of the admin be removed, and explains the holiday hours', async () => {
    const clear = vi.spyOn(api, 'clearSpecialDay').mockResolvedValue(ok(null));
    await renderTab();

    expect(await screen.findByText('Navidad')).toBeInTheDocument();
    expect(screen.getByText('Fin de año · agregada por ti')).toBeInTheDocument();
    expect(
      screen.getByText(/desde las 5:30 p\.m\. pasan a la mañana; la primera empieza a las 9:00 a\.m\./),
    ).toBeTruthy();
    const buttons = screen.getAllByRole('button', { name: 'Quitar' });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(clear).toHaveBeenCalledWith('2099-12-31'));
  });

  it('saves a class with its weekday, keeping the room and the hours it had', async () => {
    const save = vi.spyOn(api, 'saveClass').mockResolvedValue(ok(template.classes[0]));
    await renderTab('/?template=tpl-1');

    fireEvent.click(await screen.findByTitle(/^Heels/));
    expect(await screen.findByText('Editar clase de la plantilla')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar Clase' }));

    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        'tpl-1',
        {
          weekday: 3,
          start_time: '18:30',
          end_time: '19:30',
          class_definition_id: 'def',
          room_id: 'nova',
          instructor_id: null,
          capacity: 8,
        },
        'tc-1',
      ),
    );
  });
});
