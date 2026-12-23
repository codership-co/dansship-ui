import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ClassFinderField } from './class-finder-field';
import { ClassFinderResults } from './class-finder-results';

import { DansshipAPI, type ClassFinderClass, type PublishedClass } from '@core/api';
import '@core/i18n';

const modal = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));

vi.mock('@contexts', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { id: 'me' } }),
  useHoldCampaigns: vi.fn(),
}));
vi.mock('./booking-modal', () => ({
  BookingModal: (props: Record<string, unknown>) => {
    modal.props = props;

    return null;
  },
}));

const lira: ClassFinderClass = {
  id: 'lira',
  name: 'Lira',
  next_start_time: '2027-01-04T23:00:00Z',
  usual_slots: [{ weekday: 1, start_time: '18:00:00' }],
};
const telas: ClassFinderClass = { id: 'telas', name: 'Telas', next_start_time: null, usual_slots: [] };
const groups = [
  { id: 'aereos', name: 'Aéreos', classes: [lira, telas] },
  { id: null, name: 'Otras clases', classes: [{ ...telas, id: 'yoga', name: 'Yoga' }] },
];

const published = (id: string, start: string) =>
  ({
    id,
    start_time: start,
    end_time: new Date(new Date(start).getTime() + 60 * 60 * 1000).toISOString(),
    capacity: 8,
    enrolled_count: 2,
    class_definition: { name: 'Lira' },
    room: null,
    instructor: null,
  }) as unknown as PublishedClass;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ClassFinderField', () => {
  const open = (props: Partial<React.ComponentProps<typeof ClassFinderField>> = {}) => {
    const onSelect = vi.fn();

    render(<ClassFinderField groups={groups} filter={null} selection={null} onSelect={onSelect} {...props} />);
    fireEvent.click(screen.getByRole('button'));

    return onSelect;
  };

  it('lists the classes by type with their next date', () => {
    open();

    expect(screen.getByText('Próxima: lun 4 ene, 6:00 p.m.')).toBeTruthy();
    expect(screen.getAllByText('Aún sin fechas publicadas')).toHaveLength(2);
    // «Ver todas» only helps when the type has several classes.
    expect(screen.getAllByText('Ver todas')).toHaveLength(1);
  });

  it('picks a class, a type or everything, and closes', async () => {
    const onSelect = open();

    fireEvent.click(screen.getByRole('button', { name: /^Lira/ }));
    expect(onSelect).toHaveBeenLastCalledWith({ kind: 'class', slug: 'lira' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByRole('button', { name: 'Ver todas las clases de Aéreos' }));
    expect(onSelect).toHaveBeenLastCalledWith({ kind: 'type', slug: 'aereos' });

    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByRole('button', { name: /^Todas las clases/ }));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it('says what is chosen', () => {
    open({ filter: { kind: 'type', slug: 'aereos' }, selection: { kind: 'type', name: 'Aéreos', classes: [lira] } });

    expect(screen.getByText('Todas las de Aéreos')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ver todas las clases de Aéreos' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });
});

describe('ClassFinderResults', () => {
  const upcoming = () => vi.spyOn(DansshipAPI.schedules, 'getUpcomingClasses');
  const show = (classes: Array<ClassFinderClass> = [lira]) => {
    const onClear = vi.fn();

    render(
      <ClassFinderResults
        selection={{ kind: 'class', name: 'Lira', classes }}
        myBookings={[]}
        subscriptions={[]}
        onClear={onClear}
      />,
    );

    return onClear;
  };

  beforeEach(() => {
    vi.spyOn(DansshipAPI.bookings, 'getSeatAlerts').mockResolvedValue({ ok: true, data: [] } as never);
  });

  it('shows every date and opens the booking panel', async () => {
    const call = upcoming().mockResolvedValue({
      ok: true,
      data: [published('a', '2027-01-04T23:00:00Z'), published('b', '2027-01-11T23:00:00Z')],
    } as never);

    show([lira, telas]);

    expect(await screen.findByText('Lunes 4 de enero')).toBeTruthy();
    expect(screen.getByText('Lunes 11 de enero')).toBeTruthy();
    expect(screen.getByText('2 clases publicadas')).toBeTruthy();
    expect(call).toHaveBeenCalledWith(['lira', 'telas']);

    fireEvent.click(screen.getAllByRole('button', { name: /Hora:/ })[1]);
    expect(modal.props).toMatchObject({ isOpen: true, selectedClass: { id: 'b' } });
  });

  it('opens the usual days by itself when there are no dates', async () => {
    upcoming().mockResolvedValue({ ok: true, data: [] } as never);

    const onClear = show();

    expect(await screen.findByText('Aún no hay fechas publicadas')).toBeTruthy();
    expect(screen.getByText('Lunes, 6:00 p.m.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ver todo el horario' }));
    expect(onClear).toHaveBeenCalled();
  });

  it('keeps the usual days folded when there are dates', async () => {
    upcoming().mockResolvedValue({ ok: true, data: [published('a', '2027-01-04T23:00:00Z')] } as never);
    show();

    const toggle = await screen.findByRole('button', { name: 'Días habituales' });

    expect(screen.queryByText('Lunes, 6:00 p.m.')).toBeNull();
    fireEvent.click(toggle);
    expect(screen.getByText('Lunes, 6:00 p.m.')).toBeTruthy();
  });

  it('tells when the dates did not load', async () => {
    upcoming().mockResolvedValue({ ok: false } as never);
    show();

    await waitFor(() => expect(screen.queryByText('Días habituales')).toBeNull());
    expect(await screen.findByText(/No pudimos|Error|intenta/i)).toBeTruthy();
  });
});
