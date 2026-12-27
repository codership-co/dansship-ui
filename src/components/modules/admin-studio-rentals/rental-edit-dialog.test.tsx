import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RentalEditDialog } from './rental-edit-dialog';

import { type AdminRental, DansshipAPI, DansshipAPIError } from '@core/api';
import '@core/i18n';

const RENTAL = {
  id: 'r1',
  stage: 'payment_pending',
  payment_option: 'full',
  person: { id: 'p1', full_name: 'Persona Prueba', email: null },
  dates: [{ start_time: '2027-01-12T14:00:00Z', end_time: '2027-01-12T16:00:00Z', price: '70000' }],
  total_price: '70000.00',
  balance_term: 'general',
  balance_due_date: null,
  can_edit_total: true,
} as AdminRental;

const save = () => fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
const setup = () => {
  const props = { onClose: vi.fn(), onSaved: vi.fn(), onOutdated: vi.fn() };

  render(<RentalEditDialog rental={RENTAL} {...props} />);

  return props;
};

describe('RentalEditDialog', () => {
  beforeEach(() => {
    vi.spyOn(DansshipAPI.studioRentalAdmin, 'editRental').mockResolvedValue({
      ok: true,
      data: RENTAL,
      error: null,
      status: 200,
    } as never);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('closes without asking the API when nothing changed', () => {
    const { onClose } = setup();

    save();
    expect(onClose).toHaveBeenCalled();
    expect(DansshipAPI.studioRentalAdmin.editRental).not.toHaveBeenCalled();
  });

  it('reads the rental again when a payment arrived meanwhile', async () => {
    vi.mocked(DansshipAPI.studioRentalAdmin.editRental).mockResolvedValue({
      ok: false,
      data: null,
      error: new DansshipAPIError({ error_code: 'STUDIO_RENTAL_TOTAL_LOCKED' } as never, 409),
      status: 409,
    } as never);
    const { onOutdated, onSaved } = setup();

    fireEvent.change(screen.getByLabelText('Total, IVA incluido'), { target: { value: '60000' } });
    save();

    await screen.findByText(/el total no se puede cambiar/);
    await waitFor(() => expect(onOutdated).toHaveBeenCalled());
    expect(onSaved).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: 'Guardar' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
