import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ProductForm } from './product-form';

import '@core/i18n';

import type { Product } from '@core/api';

const product = {
  id: 'p1',
  name: 'Termo',
  description: null,
  price: 50000,
  sku: null,
  stock: 4,
  points_cost: null,
  category: null,
} as unknown as Product;

const renderForm = (initialData: Product) => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<ProductForm open initialData={initialData} onClose={vi.fn()} onSubmit={onSubmit} />);

  return { onSubmit, submit: () => fireEvent.submit(document.querySelector('form')!) };
};

// Radix's Checkbox and Switch measure themselves; jsdom has no ResizeObserver.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

afterEach(cleanup);

describe('ProductForm points (ADR-086)', () => {
  it('asks for the cost only when the product can be redeemed', async () => {
    const { onSubmit, submit } = renderForm(product);

    expect(screen.queryByLabelText('Puntos que cuesta')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: 'Se puede canjear con puntos' }));
    submit();
    expect(await screen.findByText('Escribe cuántos puntos cuesta.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Puntos que cuesta'), { target: { value: '120' } });
    submit();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ points_cost: 120 });
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('redeemable');
  });

  it('stops being redeemable when the switch goes off', async () => {
    const { onSubmit, submit } = renderForm({ ...product, points_cost: 120 });

    fireEvent.click(screen.getByRole('switch', { name: 'Se puede canjear con puntos' }));
    submit();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ points_cost: null });
  });
});
