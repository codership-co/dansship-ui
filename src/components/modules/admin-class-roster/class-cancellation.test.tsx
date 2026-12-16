import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  bogotaMomentLabel,
  CancelledClassWarning,
  ClassHistorySection,
  IssuedCuentaWarning,
} from './class-cancellation';

import '@core/i18n';

// 2026-12-05 08:12 in Bogotá (UTC-5).
const CANCELLED_AT = '2026-12-05T13:12:00Z';

describe('bogotaMomentLabel', () => {
  it('formats the instant as seen in Bogotá', () => {
    expect(bogotaMomentLabel(CANCELLED_AT)).toBe('5 dic 2026, 8:12 a. m.');
    // 02:00 UTC on the 6th is still the 5th in Bogotá.
    expect(bogotaMomentLabel('2026-12-06T02:00:00Z')).toBe('5 dic 2026, 9:00 p. m.');
  });
});

describe('CancelledClassWarning', () => {
  it('says who cancelled the class, the note, and that attendance reactivates it', () => {
    render(
      <CancelledClassWarning
        cancellation={{
          cancelled_at: CANCELLED_AT,
          by_system: false,
          cancelled_by_name: 'Andrea Gómez',
          note: 'Quorum',
        }}
      />,
    );

    expect(screen.getByText('Esta clase está cancelada')).toBeInTheDocument();
    expect(
      screen.getByText('La canceló Andrea Gómez (admin) el 5 dic 2026, 8:12 a. m. Nota: «Quorum».'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Al registrar la asistencia, la clase se reactiva y vuelve a contar para el pago de la instructora.',
      ),
    ).toBeInTheDocument();
  });

  it('names the system when no person cancelled it', () => {
    render(<CancelledClassWarning cancellation={{ cancelled_at: CANCELLED_AT, by_system: true, note: null }} />);

    expect(screen.getByText('La canceló el sistema el 5 dic 2026, 8:12 a. m.')).toBeInTheDocument();
  });
});

describe('IssuedCuentaWarning', () => {
  it('explains that the issued cuenta does not include a cancelled class', () => {
    render(<IssuedCuentaWarning excludesClass rosterIsEmpty />);

    expect(screen.getByText('La cuenta de cobro de este corte ya se emitió')).toBeInTheDocument();
    expect(
      screen.getByText(
        'No incluye esta clase porque estaba cancelada. Si corresponde, anula esa cuenta y vuelve a emitirla.',
      ),
    ).toBeInTheDocument();
  });

  it('keeps the existing copy for a live class', () => {
    render(<IssuedCuentaWarning excludesClass={false} rosterIsEmpty={false} />);

    expect(screen.getByText('Esta clase ya está en una cuenta de cobro')).toBeInTheDocument();
  });
});

describe('ClassHistorySection', () => {
  it('renders nothing without entries', () => {
    const { container } = render(<ClassHistorySection history={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('lists the cancellation and the reactivation with who and why', () => {
    render(
      <ClassHistorySection
        history={[
          {
            kind: 'cancelled',
            occurred_at: CANCELLED_AT,
            by_system: false,
            actor_name: 'Andrea Gómez',
            note: 'Quorum',
          },
          {
            kind: 'reactivated',
            occurred_at: '2026-12-16T15:30:00Z',
            by_system: false,
            actor_name: 'Andrea Gómez',
            attendee_name: 'Laura Beltrán',
          },
        ]}
      />,
    );

    expect(screen.getByText('Historial de la clase')).toBeInTheDocument();
    expect(screen.getByText('Cancelada')).toBeInTheDocument();
    expect(screen.getByText('Reactivada')).toBeInTheDocument();
    expect(screen.getByText('16 dic 2026, 10:30 a. m.')).toBeInTheDocument();
    expect(screen.getAllByText('· Andrea Gómez (admin)')).toHaveLength(2);
    expect(screen.getByText('Nota: «Quorum»')).toBeInTheDocument();
    expect(screen.getByText('Al registrar la asistencia de Laura Beltrán')).toBeInTheDocument();
    expect(screen.queryByText('Sin devolver la clase a las inscritas')).not.toBeInTheDocument();
  });

  it('marks a past class cancelled without giving the class back', () => {
    render(
      <ClassHistorySection
        history={[
          {
            kind: 'cancelled',
            occurred_at: CANCELLED_AT,
            by_system: false,
            actor_name: 'Andrea Gómez',
            note: 'Acordaron no tomar la clase',
            credits_withheld: true,
          },
        ]}
      />,
    );

    expect(screen.getByText('Nota: «Acordaron no tomar la clase»')).toBeInTheDocument();
    expect(screen.getByText('Sin devolver la clase a las inscritas')).toBeInTheDocument();
  });
});
