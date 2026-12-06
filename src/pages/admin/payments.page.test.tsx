import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AdminPaymentsPage } from './payments.page';

import '@core/i18n';

let canInvoice = true;

vi.mock('@contexts', async importOriginal => ({
  ...(await importOriginal<object>()),
  SecurityGuard: (Component: unknown) => Component,
  usePermissions: () => canInvoice,
}));

vi.mock('@components/modules', () => ({
  AdminPaymentsPanel: () => <div>payments panel</div>,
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
    canInvoice = true;
    show('/admin/payments?tab=invoices');
    expect(screen.getByText('invoices panel')).toBeTruthy();
  });

  it('has no invoices tab without the permission', () => {
    canInvoice = false;
    show('/admin/payments?tab=invoices');
    expect(screen.getByText('payments panel')).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
  });
});
