import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { RentalDetail } from './rental-detail';

import '@core/i18n';

import type { RentalBooking } from '@core/api';

const rental = {
  id: 'r1',
  status: 'on_hold',
  space: { kind: 'room', name: 'Salón Nova', room_id: 'n', space_group_id: null, items: [] },
  dates: [{ start_time: '2099-10-13T15:00:00Z', end_time: '2099-10-13T17:00:00Z', price: '70000' }],
  total_price: '70000',
  pending_amount: '35000',
  currency: 'COP',
  payment_option: 'fifty_fifty',
  balance_due_date: '2099-10-12',
  payments: [
    {
      id: 'p1',
      phase: 'deposit',
      status: 'approved',
      payment_method_type: 'wallet',
      amount: '0',
      wallet_amount_applied: '35000',
      has_proof: false,
      expires_at: null,
    },
  ],
  can_cancel: false,
  cancellation_reason: null,
} as unknown as RentalBooking;

describe('RentalDetail', () => {
  it('counts what the wallet paid in the deposit and names the method', () => {
    render(<RentalDetail rental={rental} onChanged={vi.fn()} />, { wrapper: MemoryRouter });

    expect(screen.getByText(/35\.000 · pagado/)).toBeTruthy();
    expect(screen.getByText('Billetera')).toBeTruthy();
  });
});
