import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { LentClassesSection } from './lent-classes-section';

import '@core/i18n';

import type { LentClass } from '@core/api';

const lent = (extra: Partial<LentClass> = {}): LentClass => ({
  booking_id: 'booking-1',
  borrower_name: 'Laura',
  class_name: 'Pole Sport',
  start_time: '2026-12-20T15:00:00Z',
  end_time: '2026-12-20T16:00:00Z',
  status: 'attended',
  credit_restored: false,
  ...extra,
});

describe('LentClassesSection', () => {
  afterEach(cleanup);

  it('is hidden when nobody used a class of the plan', () => {
    const { container } = render(<LentClassesSection items={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('says who used the class and what happened with it', () => {
    render(
      <LentClassesSection
        items={[
          lent(),
          lent({
            booking_id: 'booking-2',
            status: 'cancelled',
            credit_restored: true,
          }),
        ]}
      />,
    );

    expect(screen.getByText('Clase usada por Laura')).toBeInTheDocument();
    expect(screen.getByText('Clase para Laura')).toBeInTheDocument();
    expect(screen.getByText('Asistió')).toBeInTheDocument();
    expect(screen.getByText('Volvió a tu plan')).toBeInTheDocument();
  });
});
