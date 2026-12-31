import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RateDialog, type RateTarget } from './rate-dialog';

import { DansshipAPI } from '@core/api';
import '@core/i18n';

const TAX = { id: 'iva', name: 'IVA', is_active: true, current_percentage: 19 } as never;
const open = (target: Partial<RateTarget>) =>
  render(
    <RateDialog
      target={{ title: 'Salón Nova', room_id: 'nova', rate: null, ...target }}
      rateHours={2}
      taxTypes={[TAX]}
      defaultTax='iva'
      onClose={vi.fn()}
      onSaved={vi.fn()}
    />,
  );
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const PRICES = { General: '25000', 'General por mayor': '20000', Comunidad: '22000', 'Comunidad por mayor': '15000' };

describe('RateDialog', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('saves the four prices and the units of an equipment type', async () => {
    const save = vi
      .spyOn(DansshipAPI.studioRentalAdmin, 'saveRate')
      .mockResolvedValue({ ok: true, data: null, error: null, status: 200 } as never);

    open({ newTypes: ['lyra'] });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(screen.getByRole('alert').textContent).toMatch(/cuántos hay/);

    type('¿Cuántos hay para rentar?', '2');
    Object.entries(PRICES).forEach(([label, value]) => type(label, value));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({
        room_id: 'nova',
        resource_type: 'lyra',
        quantity: 2,
        general_price: '25000',
        general_bulk_price: '20000',
        community_price: '22000',
        community_bulk_price: '15000',
        tax_type_id: 'iva',
        is_active: true,
      }),
    );
  });

  it('never sends units for a whole room', async () => {
    const save = vi
      .spyOn(DansshipAPI.studioRentalAdmin, 'saveRate')
      .mockResolvedValue({ ok: true, data: null, error: null, status: 200 } as never);

    open({});
    Object.entries(PRICES).forEach(([label, value]) => type(label, value));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][0]).not.toHaveProperty('quantity');
  });
});
