import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PaymentAssignmentsPanel } from './payment-assignments-panel';

import { DansshipAPI, DansshipAPIError } from '@core/api';
import '@core/i18n';

const ok = <T,>(data: T) => ({ ok: true, data, status: 200, error: null }) as never;
const assignment = {
  id: 'assignment-1',
  user_id: 'user-1',
  full_name: 'Ana Gómez',
  email: 'ana@example.com',
  payment_type: 'fixed_amount',
  amount: 100000,
  start_date: '2026-11-01',
  end_date: null,
  state: 'active',
};

async function saveRefusedWith(code: string) {
  vi.spyOn(DansshipAPI.instructorPaymentsAdmin, 'updatePaymentAssignment').mockResolvedValue({
    ok: false,
    data: null,
    status: 422,
    error: new DansshipAPIError({ error_code: code } as never, 422, code),
  } as never);
  render(
    <MemoryRouter>
      <PaymentAssignmentsPanel onReady={() => undefined} />
    </MemoryRouter>,
  );

  fireEvent.click(await screen.findByRole('button', { name: /Ana Gómez/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Editar' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
}

describe('PaymentAssignmentsPanel', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.spyOn(toast, 'error').mockReturnValue('toast');
    vi.spyOn(DansshipAPI.instructorPaymentsAdmin, 'listPaymentAssignments').mockResolvedValue(
      ok({ items: [assignment], total: 1 }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('explains that the dates overlap another assignment', async () => {
    await saveRefusedWith('PAYMENT_ASSIGNMENT_OVERLAP');

    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('se cruzan con otra vinculación'));
  });

  it('keeps the general message for any other error', async () => {
    await saveRefusedWith('INTERNAL_SERVER_ERROR');

    expect(toast.error).toHaveBeenCalledWith('No se pudo guardar la vinculación de pago.');
  });
});
