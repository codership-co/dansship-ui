import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GiftPaymentResult } from './gift-payment-result';

import { GiftListItem, GiftOrderStatus } from '@core/api';
import '@core/i18n';

const listSent = vi.fn();

vi.mock('@core/api', async importOriginal => ({
  ...(await importOriginal<typeof import('@core/api')>()),
  DansshipAPI: { gifts: { listSent: () => listSent(), downloadCardPdf: vi.fn() } },
}));

const gift = (overrides: Partial<GiftListItem>): GiftListItem => ({
  id: 'g1',
  plan_name: 'Baile x4',
  payment_intent_id: 'pi-1',
  classes_included: 4,
  card_code: 'abc',
  recipient_name: 'Ana',
  recipient_email: 'ana@example.com',
  message: null,
  is_anonymous: false,
  sender_display_name: 'Laura',
  status: GiftOrderStatus.PENDING_PAYMENT,
  claim_deadline: null,
  claimed_at: null,
  created_at: '2026-12-15T12:00:00Z',
  can_claim: false,
  scheduled_send_date: null,
  email_sent: false,
  claim_email_sent_at: null,
  send_hour: 7,
  max_send_date: '2027-01-14',
  can_change_send_date: true,
  can_download_card: false,
  ...overrides,
});

const renderResult = (item: GiftListItem) => {
  listSent.mockResolvedValue({ ok: true, data: [item] });
  render(
    <MemoryRouter>
      <GiftPaymentResult paymentIntentId='pi-1' />
    </MemoryRouter>,
  );
};

describe('GiftPaymentResult', () => {
  afterEach(() => {
    cleanup();
    listSent.mockReset();
  });

  it('shows a gift with no chosen day instead of breaking the page', async () => {
    renderResult(gift({ scheduled_send_date: null }));

    expect(await screen.findByText(/Ana/)).toBeInTheDocument();
  });

  it('shows the chosen day and hour of a scheduled gift', async () => {
    renderResult(gift({ scheduled_send_date: '2099-12-24' }));

    expect(await screen.findByText(/24 de diciembre de 2099.*7:00/)).toBeInTheDocument();
  });
});
