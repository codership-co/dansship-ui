import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ClassRoster } from './class-roster';

import { DansshipAPI } from '@core/api';
import '@core/i18n';

vi.mock('@contexts', async () => {
  const actual = await vi.importActual<typeof import('@contexts')>('@contexts');

  return { ...actual, useOrPermissions: () => false };
});

const student = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  id: `booking-${id}`,
  user_id: id,
  user_full_name: name,
  status: 'active' as const,
  created_at: '2026-12-10T15:00:00.000Z',
  ...extra,
});

describe('ClassRoster birthdays (ADR-075)', () => {
  beforeEach(() => {
    vi.spyOn(DansshipAPI.instructors, 'getClassRoster').mockResolvedValue({
      ok: true,
      data: {
        class_id: 'class-1',
        capacity: 8,
        start_time: '2026-12-15T23:00:00.000Z',
        enrolled: [
          student('u1', 'Mariana López', { has_birthday_on_class_day: true }),
          student('u2', 'Valentina Ríos'),
        ],
      },
      error: null,
    } as never);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows the cake only next to who celebrates on the class day', async () => {
    render(
      <MemoryRouter>
        <ClassRoster classId='class-1' className='Pole Dance Básico' startTime='2026-12-15T23:00:00.000Z' />
      </MemoryRouter>,
    );

    expect((await screen.findAllByText('Valentina Ríos')).length).toBeGreaterThan(0);
    const cakes = screen.getAllByRole('img', { name: 'Cumple años el día de esta clase' });
    // Mobile cards and desktop table render the same attendee once each.
    expect(cakes.length).toBeGreaterThan(0);
    cakes.forEach(cake => expect(cake.parentElement).toHaveTextContent('Mariana López'));
  });
});
