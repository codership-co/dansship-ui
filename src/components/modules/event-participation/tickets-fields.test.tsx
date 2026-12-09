import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { emptyTicket } from './tickets';
import { TicketsFields } from './tickets-fields';

import '@core/i18n';

function Fields() {
  const [tickets, setTickets] = useState([
    { ...emptyTicket(), full_name: 'Laura', email: 'laura@x.com' },
    { ...emptyTicket(), full_name: 'Andrés', email: 'andres@x.com' },
  ]);
  const [shared, setShared] = useState(false);
  const [delivery, setDelivery] = useState('');

  return (
    <TicketsFields
      tickets={tickets}
      onChange={setTickets}
      errors={{}}
      minors={{ allowed: false, max_age: null, per_adult_max: null, price: null }}
      familyMinors={[]}
      maxTickets={10}
      sharedInbox={shared}
      deliveryEmail={delivery}
      onDeliveryEmailChange={setDelivery}
      onSharedInboxChange={value => {
        setShared(value);

        if (value) setTickets(current => current.map(ticket => ({ ...ticket, email: '' })));
      }}
    />
  );
}

describe('TicketsFields', () => {
  afterEach(() => cleanup());

  it('asks for one inbox and hides the other emails when the box is checked', () => {
    render(<Fields />);

    expect(screen.getAllByLabelText('Correo de quien asiste *')).toHaveLength(2);
    expect(screen.queryByLabelText('Correo que recibe las entradas *')).toBeNull();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Enviar todas las entradas a este correo' }));

    expect(screen.queryByLabelText('Correo de quien asiste *')).toBeNull();
    expect(screen.getByLabelText('Correo que recibe las entradas *')).toBeInTheDocument();
    expect(screen.getByText(/paga la tarifa de público/)).toBeInTheDocument();
  });
});
