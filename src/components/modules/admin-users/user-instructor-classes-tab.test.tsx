import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UserInstructorClassesTab } from './user-instructor-classes-tab';

import { DansshipAPI, type InstructorClassItem } from '@core/api';
import '@core/i18n';

const classItem = (overrides: Partial<InstructorClassItem> = {}): InstructorClassItem => ({
  id: 'class-1',
  class_name: 'Pole Sport',
  room_name: 'Salón Pole',
  start_time: '2026-12-01T15:00:00Z',
  end_time: '2026-12-01T16:00:00Z',
  status: 'taught',
  cancellation_reason: null,
  ...overrides,
});

const pageOf = (items: Array<InstructorClassItem>, total = items.length) =>
  ({ ok: true, data: { items, total, limit: 20, offset: 0 } }) as never;

const renderTab = () =>
  render(
    <MemoryRouter>
      <UserInstructorClassesTab userId='user-1' />
    </MemoryRouter>,
  );

const pickStatus = async (label: string) => {
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Estado' }), { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('option', { name: label }));
};

describe('UserInstructorClassesTab', () => {
  const getClasses = vi.spyOn(DansshipAPI.schedulesAdmin, 'getInstructorClasses');

  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    getClasses.mockResolvedValue(pageOf([classItem()], 45));
  });

  afterEach(() => {
    cleanup();
    getClasses.mockReset();
  });

  it('opens on every class, first page', async () => {
    renderTab();

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Estado' })).toHaveTextContent('Todas');
    expect(getClasses).toHaveBeenCalledExactlyOnceWith('user-1', {
      status: undefined,
      from: undefined,
      to: undefined,
      limit: 20,
      offset: 0,
    });
  });

  it('pages through the list and goes back to page 1 when the status changes', async () => {
    renderTab();
    fireEvent.click(await screen.findByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument();
    expect(getClasses).toHaveBeenLastCalledWith('user-1', expect.objectContaining({ offset: 20 }));

    await pickStatus('Canceladas');

    await waitFor(() =>
      expect(getClasses).toHaveBeenLastCalledWith(
        'user-1',
        expect.objectContaining({ status: 'cancelled', offset: 0 }),
      ),
    );
    expect(await screen.findByText('Página 1 de 3')).toBeInTheDocument();
  });

  it('filters by day, goes back to page 1 and clears the dates', async () => {
    renderTab();
    fireEvent.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await screen.findByText('Página 2 de 3');

    fireEvent.click(screen.getAllByRole('button', { name: 'Elegir fecha' })[0]);
    const calendar = await screen.findByRole('grid');

    fireEvent.click(within(calendar).getAllByText('15')[0]);

    await waitFor(() =>
      expect(getClasses).toHaveBeenLastCalledWith(
        'user-1',
        expect.objectContaining({ from: expect.stringMatching(/^\d{4}-\d{2}-15$/), to: undefined, offset: 0 }),
      ),
    );

    fireEvent.click(screen.getByText('Quitar fechas'));

    await waitFor(() =>
      expect(getClasses).toHaveBeenLastCalledWith('user-1', expect.objectContaining({ from: undefined })),
    );
  });

  it('shows the status and the reason of a cancelled class', async () => {
    getClasses.mockResolvedValue(
      pageOf([classItem({ status: 'cancelled', cancellation_reason: 'Salón en mantenimiento' })]),
    );
    renderTab();

    const table = within(await screen.findByRole('table'));

    expect(table.getByText('Cancelada')).toBeInTheDocument();
    expect(table.getByText('Salón en mantenimiento')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Paginación' })).not.toBeInTheDocument();
  });

  it('says when no class matches the filters', async () => {
    getClasses.mockResolvedValue(pageOf([]));
    renderTab();

    expect(await screen.findByText('No hay clases con estos filtros.')).toBeInTheDocument();
  });

  it.each([
    ['a failed response', () => getClasses.mockResolvedValueOnce({ ok: false, data: null } as never)],
    ['a network error', () => getClasses.mockRejectedValueOnce(new Error('offline'))],
  ])('shows an error instead of an empty list on %s, and retries', async (_name, fail) => {
    fail();
    renderTab();

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar las clases.');

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});
