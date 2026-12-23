import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ClassesTab } from './classes-tab';

import { DANSSHIP_ERROR_CODE, DansshipAPI, DansshipAPIError } from '@core/api';
import '@core/i18n';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('sonner', () => ({ toast }));

const api = DansshipAPI.inventoryAdmin;
const type = (id: string, name: string, is_active = true) => ({ id, name, is_active, position: 1 });
const types = [
  type('11111111-1111-4111-8111-111111111111', 'Pole'),
  type('22222222-2222-4222-8222-222222222222', 'Kids', false),
];
const group = { id: '33333333-3333-4333-8333-333333333333', name: 'Grupo A' };
const definition = {
  id: 'c1',
  name: 'Mini pole',
  duration_minutes: 60,
  max_participants: 8,
  class_group_id: group.id,
  class_type_id: types[1].id,
  is_active: true,
};
const ok = (data: unknown) => ({ ok: true, data }) as never;

describe('class types in the class catalog', () => {
  beforeEach(async () => {
    vi.spyOn(api, 'getClassTypes').mockResolvedValue(ok(types));
    vi.spyOn(api, 'getClassGroups').mockResolvedValue(ok([group]));
    vi.spyOn(api, 'getClasses').mockResolvedValue(ok([definition, { ...definition, id: 'c2', class_type_id: null }]));
    render(<ClassesTab />);
    await screen.findByText('Tipos de clase');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('adds a type and reloads the list', async () => {
    const create = vi.spyOn(api, 'createClassType').mockResolvedValue(ok(types[0]));

    fireEvent.change(screen.getByLabelText('Nuevo tipo'), { target: { value: '  Circo ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar tipo' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Tipo agregado'));
    expect(create).toHaveBeenCalledWith('Circo');
    expect(api.getClassTypes).toHaveBeenCalledTimes(2);
  });

  it('explains that the name is taken and keeps the text', async () => {
    const error = Object.assign(Object.create(DansshipAPIError.prototype), {
      body: { error_code: DANSSHIP_ERROR_CODE.CLASS_TYPE_NAME_TAKEN },
    });

    vi.spyOn(api, 'renameClassType').mockResolvedValue({ ok: false, error } as never);
    fireEvent.click(screen.getByRole('button', { name: 'Editar Pole' }));
    fireEvent.change(screen.getByLabelText('Nombre del tipo'), { target: { value: 'Kids' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Ya hay un tipo')));
    expect((screen.getByLabelText('Nombre del tipo') as HTMLInputElement).value).toBe('Kids');
  });

  it('deactivates and reactivates', async () => {
    const setActive = vi.spyOn(api, 'setClassTypeActive').mockResolvedValue(ok(types[0]));

    fireEvent.click(screen.getByRole('button', { name: 'Desactivar Pole' }));
    await waitFor(() => expect(setActive).toHaveBeenCalledWith(types[0].id, false));
    await waitFor(() =>
      expect((screen.getByRole('button', { name: 'Reactivar Kids' }) as HTMLButtonElement).disabled).toBe(false),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reactivar Kids' }));
    await waitFor(() => expect(setActive).toHaveBeenCalledWith(types[1].id, true));
  });

  it('shows the type of each class and keeps an inactive one when editing', async () => {
    const update = vi.spyOn(api, 'updateClass').mockResolvedValue(ok(definition));

    expect(screen.getByText('Sin tipo')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Editar' })[0]);
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar' }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith('c1', expect.objectContaining({ class_type_id: types[1].id })),
    );
  });

  it('asks for the type of a class that has none', async () => {
    const update = vi.spyOn(api, 'updateClass');

    fireEvent.click(screen.getAllByRole('button', { name: 'Editar' })[1]);
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Este campo es obligatorio')).toBeTruthy();
    expect(update).not.toHaveBeenCalled();
  });
});
