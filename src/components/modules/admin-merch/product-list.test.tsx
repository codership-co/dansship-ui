import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProductList } from './product-list';

import '@core/i18n';

import type { Product } from '@core/api';

const { getProducts, deactivateProduct } = vi.hoisted(() => ({ getProducts: vi.fn(), deactivateProduct: vi.fn() }));

vi.mock('@core/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  DansshipAPI: { merchAdmin: { getProducts, deactivateProduct } },
}));

const product = (isActive: boolean) =>
  ({ id: 'p1', name: 'Termo', price: 40000, stock: 2, points_cost: 120, is_active: isActive }) as unknown as Product;

describe('ProductList', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the change after deactivating a product', async () => {
    getProducts.mockResolvedValueOnce({ data: [product(true)], ok: true });
    getProducts.mockResolvedValueOnce({ data: [product(false)], ok: true });
    deactivateProduct.mockResolvedValue({ data: product(false), ok: true });
    render(<ProductList />);

    fireEvent.click(await screen.findByRole('button', { name: 'Desactivar' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('¿Desactivar Termo?');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Desactivar' }));

    expect(await screen.findByRole('button', { name: 'Reactivar' })).toBeInTheDocument();
    await waitFor(() => expect(getProducts).toHaveBeenCalledTimes(2));
  });
});
