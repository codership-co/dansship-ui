import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PaymentsResultPage } from './payments-result.page';

import { PaymentMethod, PaymentStatus } from '@core/api';
import i18n from '@core/i18n';

const loaded = vi.hoisted(() => ({ status: '' }));

vi.mock('react-router', async original => ({
  ...(await original<typeof import('react-router')>()),
  useRevalidator: () => ({ revalidate: vi.fn() }),
  useLoaderData: () => ({
    intentId: 'intent-1',
    boldStatusParam: '',
    intent: {
      id: 'intent-1',
      status: loaded.status,
      payment_method_type: PaymentMethod.TRANSFER,
      amount: 100000,
      wallet_amount_applied: 0,
      currency: 'COP',
      created_at: '2026-12-26T15:00:00Z',
      reference_id: 'REF',
      proof_url: null,
      is_gift: false,
      purchase_reference: null,
    },
  }),
}));
vi.mock('@components/modules', () => ({ PaymentStatusBadge: () => null, UserPaymentHistory: () => null }));
vi.mock('@components/modules/gifts', () => ({ GiftPaymentResult: () => null }));

describe('PaymentsResultPage', () => {
  afterEach(cleanup);

  it('offers the receipt upload while the transfer is in review', () => {
    loaded.status = PaymentStatus.PENDING_MANUAL_REVIEW;
    render(<PaymentsResultPage />, { wrapper: MemoryRouter });

    expect(screen.getByRole('button', { name: i18n.t('payments:uploadProof') })).toBeInTheDocument();
  });

  it.each([PaymentStatus.APPROVED, PaymentStatus.REJECTED, PaymentStatus.CANCELLED, PaymentStatus.EXPIRED])(
    'offers no receipt upload once the transfer is %s, because the API refuses it',
    status => {
      loaded.status = status;
      render(<PaymentsResultPage />, { wrapper: MemoryRouter });

      expect(screen.queryByRole('button', { name: i18n.t('payments:uploadProof') })).not.toBeInTheDocument();
      expect(screen.queryByText(i18n.t('payments:proofMissingOnResult'))).not.toBeInTheDocument();
    },
  );
});
