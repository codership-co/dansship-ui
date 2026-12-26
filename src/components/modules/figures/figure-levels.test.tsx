import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { FigureCatalogCard } from './figure-catalog-card';
import { FigureCatalogSidebarFilters } from './figure-catalog-sidebar-filters';

import '@core/i18n';

import type { Figure } from '@core/api';

describe('figure levels in the catalogue', () => {
  it('names a figure with the same four levels the admin uses', () => {
    const figure = { id: 1, name: 'Ayesha', type: 'inverts', difficulty: 'intermediate-advance' } as Figure;
    render(
      <MemoryRouter>
        <FigureCatalogCard figure={figure} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Intermedio avanzado')).toBeInTheDocument();
  });

  it('filters by the intermediate-advanced level', () => {
    const setFilters = vi.fn();
    render(<FigureCatalogSidebarFilters filters={{ sortBy: 'name' }} setFilters={setFilters} />);

    fireEvent.click(screen.getByRole('button', { name: 'Intermedio avanzado' }));

    expect(setFilters.mock.calls[0][0]({ sortBy: 'name' })).toMatchObject({ difficulty: 'intermediate-advance' });
  });
});
