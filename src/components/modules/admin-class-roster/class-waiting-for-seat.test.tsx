import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ClassWaitingForSeatSection } from './class-waiting-for-seat';

import '@core/i18n';

import type { ClassSeatAlertWaiting } from '@core/api';

const person = (overrides: Partial<ClassSeatAlertWaiting> = {}): ClassSeatAlertWaiting => ({
  user_id: 'user-1',
  full_name: 'Ana Prueba',
  email: 'ana@example.com',
  guardian_name: null,
  class_level: 'beginner',
  activated_at: '2026-12-17T13:05:00Z',
  ...overrides,
});

describe('ClassWaitingForSeatSection', () => {
  afterEach(() => {
    cleanup();
  });

  it('lists who waits, with the guardian of a minor and the Bogotá time', () => {
    render(
      <ClassWaitingForSeatSection
        waiting={[
          person(),
          person({
            user_id: 'minor-1',
            full_name: 'Sofía Prueba',
            email: 'laura@example.com',
            guardian_name: 'Laura Prueba',
            class_level: null,
          }),
        ]}
      />,
    );

    expect(screen.getByText('Esperan cupo (2)')).toBeTruthy();
    expect(screen.getByText('2 personas pidieron que les avisemos si se libera un cupo.')).toBeTruthy();
    expect(screen.getAllByText('ana@example.com')).toHaveLength(2);
    expect(screen.getAllByText('Acudiente: Laura Prueba')).toHaveLength(2);
    expect(screen.getAllByText('Sin nivel')).toHaveLength(2);
    expect(screen.getAllByText(/17 dic 2026, 8:05/)).toHaveLength(4);
  });

  it('speaks of one person in singular', () => {
    render(<ClassWaitingForSeatSection waiting={[person()]} />);

    expect(screen.getByText('1 persona pidió que le avisemos si se libera un cupo.')).toBeTruthy();
  });

  it.each([undefined, []])('shows nothing when nobody waits', waiting => {
    const { container } = render(<ClassWaitingForSeatSection waiting={waiting} />);

    expect(container.childElementCount).toBe(0);
  });
});
