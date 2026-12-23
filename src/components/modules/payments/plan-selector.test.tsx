import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PlanSelector } from './plan-selector';

import '@core/i18n';

import type { PublicPlan } from '@core/api';

const mocks = vi.hoisted(() => ({ isAuthenticated: false, pendingPlanId: null as string | null }));

vi.mock('@contexts', () => ({ useAuth: () => ({ isAuthenticated: mocks.isAuthenticated }) }));
vi.mock('@hooks', () => ({ useProfileGate: () => ({ ensureProfile: () => true }) }));
vi.mock('@helpers', async importOriginal => ({
  ...(await importOriginal<typeof import('@helpers')>()),
  consumePendingPlanCheckoutIntent: () => mocks.pendingPlanId,
}));
vi.mock('./checkout-modal', () => ({
  CheckoutModal: ({ plan }: { plan: PublicPlan }) => <div role='dialog'>{plan.name}</div>,
}));

const plan = (name: string, classes: number, isRecommended = false): PublicPlan => ({
  id: name,
  name,
  price: 100000,
  currency: 'COP',
  classes_included: classes,
  validity_days: 30,
  is_recommended: isRecommended,
});

const plans = [
  plan('Baile x4', 4),
  plan('Baile x8', 8),
  plan('Libre x4', 4),
  plan('Libre x8', 8, true),
  plan('Clase Individual', 1),
];

const renderSelector = (items = plans, filterable = true) =>
  render(
    <MemoryRouter>
      <PlanSelector plans={items} filterable={filterable} />
    </MemoryRouter>,
  );

const visiblePlans = () => screen.getAllByRole('button', { name: /^Elegir/ }).map(button => button.textContent);

describe('PlanSelector class count filter', () => {
  beforeEach(() => {
    mocks.isAuthenticated = false;
    mocks.pendingPlanId = null;
  });
  afterEach(cleanup);

  it('opens on the recommended plan class count', () => {
    renderSelector();

    expect(screen.getByRole('button', { name: '8 clases al mes' })).toHaveAttribute('aria-pressed', 'true');
    expect(visiblePlans()).toEqual(['Elegir Baile x8', 'Elegir Libre x8']);
    expect(screen.getByRole('status')).toHaveTextContent('2 planes de 8 clases al mes');
  });

  it('shows the plans of the chosen count, and all of them with «Todos»', () => {
    renderSelector();

    fireEvent.click(screen.getByRole('button', { name: '1 clase' }));
    expect(visiblePlans()).toEqual(['Elegir Clase Individual']);
    expect(screen.getByRole('status')).toHaveTextContent('1 plan de 1 clase');

    fireEvent.click(screen.getByRole('button', { name: 'Todos los planes' }));
    expect(visiblePlans()).toHaveLength(5);
    expect(screen.getByRole('status')).toHaveTextContent('5 planes disponibles');
  });

  it('opens on every plan when none is recommended', () => {
    renderSelector([plan('Baile x4', 4), plan('Baile x8', 8)]);

    expect(screen.getByRole('button', { name: 'Todos los planes' })).toHaveAttribute('aria-pressed', 'true');
    expect(visiblePlans()).toHaveLength(2);
  });

  it('hides the filter when there is a single class count, or when the screen does not ask for it', () => {
    renderSelector([plan('Baile x8', 8), plan('Libre x8', 8, true)]);
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    cleanup();

    renderSelector(plans, false);
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(visiblePlans()).toHaveLength(5);
  });

  it('resumes the purchase of a plan the filter is hiding', () => {
    mocks.isAuthenticated = true;
    mocks.pendingPlanId = 'Baile x4';
    renderSelector();

    expect(visiblePlans()).not.toContain('Elegir Baile x4');
    expect(screen.getByRole('dialog')).toHaveTextContent('Baile x4');
  });
});
