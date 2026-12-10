import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { emptyTicket } from './tickets';
import { TicketsFields } from './tickets-fields';

import '@core/i18n';

const MINORS = { allowed: true, max_age: 12, per_adult_max: 3, price: null };

function Fields({ adults = 2 }: { adults?: number }) {
  const [tickets, setTickets] = useState(
    Array.from({ length: adults }, (_, index) => ({ ...emptyTicket(), full_name: `Persona ${index + 1}` })),
  );
  const [inbox, setInbox] = useState<number | null>(null);

  return (
    <TicketsFields
      tickets={tickets}
      onChange={setTickets}
      errors={{}}
      minors={MINORS}
      familyMinors={[]}
      maxTickets={10}
      inboxIndex={inbox}
      onInboxChange={setInbox}
    />
  );
}

describe('TicketsFields', () => {
  afterEach(() => cleanup());

  it('offers the inbox in each adult entry and makes the other emails optional', () => {
    render(<Fields />);

    expect(screen.getAllByLabelText('Correo de quien asiste *')).toHaveLength(2);
    const boxes = screen.getAllByRole('checkbox', { name: 'Quiero que a este correo lleguen todas las entradas' });

    expect(boxes).toHaveLength(2);

    fireEvent.click(boxes[1]);

    expect(screen.getAllByLabelText('Correo de quien asiste *')).toHaveLength(1);
    expect(screen.getByLabelText('Correo de quien asiste (opcional)')).toHaveAttribute('id', 'ticket-email-0');
  });

  it('has no inbox choice with a single adult and no remaining seats copy', () => {
    render(<Fields adults={1} />);

    expect(screen.queryByRole('checkbox', { name: 'Quiero que a este correo lleguen todas las entradas' })).toBeNull();
    expect(screen.queryByText(/Quedan/)).toBeNull();
    expect(screen.getByText('Los menores de 12 años no ocupan cupo.')).toBeInTheDocument();
  });
});
