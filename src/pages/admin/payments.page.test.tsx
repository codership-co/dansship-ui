import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AdminPaymentsPage } from './payments.page';

import '@core/i18n';
import { PERMISSION } from '@core/permissions';

let permissions: Array<PERMISSION> = [];

vi.mock('@contexts', async importOriginal => ({
  ...(await importOriginal<object>()),
  SecurityGuard: (Component: unknown) => Component,
  usePermissions: ({ andPermissions }: { andPermissions: Array<PERMISSION> }) =>
    andPermissions.every(permission => permissions.includes(permission)),
}));

vi.mock('@components/modules', () => ({
  AdminPaymentsPanel: () => <div>payments panel</div>,
  ExpensesPanel: () => <div>expenses panel</div>,
  InvoicesPanel: () => <div>invoices panel</div>,
}));

const show = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <AdminPaymentsPage />
    </MemoryRouter>,
  );

describe('AdminPaymentsPage', () => {
  afterEach(cleanup);

  it('opens the invoices tab from the URL', () => {
    permissions = [PERMISSION.ELECTRONIC_INVOICE_MANAGE];
    show('/admin/payments?tab=invoices');
    expect(screen.getByText('invoices panel')).toBeTruthy();
  });

  it('opens the expenses tab only with the finance permission', () => {
    permissions = [PERMISSION.FINANCE_MANAGE];
    show('/admin/payments?tab=expenses');
    expect(screen.getByText('expenses panel')).toBeTruthy();
    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Ingresos', 'Gastos']);
    cleanup();
    permissions = [PERMISSION.ELECTRONIC_INVOICE_MANAGE];
    show('/admin/payments?tab=expenses');
    expect(screen.getByText('payments panel')).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Gastos' })).toBeNull();
  });

  it('has no tabs without permissions', () => {
    permissions = [];
    show('/admin/payments?tab=invoices');
    expect(screen.getByText('payments panel')).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
  });
});
