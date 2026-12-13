import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UserPaymentDocumentsTab } from './user-payment-documents-tab';

import { DansshipAPI, type PaymentDocument, type PaymentProfile, type SocialSecurityPeriodStatus } from '@core/api';
import '@core/i18n';

function mockProfile(
  overrides: Partial<PaymentProfile>,
  periods: Array<SocialSecurityPeriodStatus> = [],
  documents: Array<PaymentDocument> = [],
) {
  const profile = {
    user_id: 'user-1',
    payment_type: 'hourly_classes',
    has_rut: true,
    has_bank_certificate: true,
    has_signature: true,
    has_social_security: false,
    bank_name: 'Bancolombia',
    account_type: 'savings',
    account_number: '0011223344',
    is_complete: true,
    missing_requirements: [],
    cuenta_de_cobro_enabled: true,
    ...overrides,
  };

  vi.spyOn(DansshipAPI.instructorPaymentsAdmin, 'getUserPaymentDocuments').mockResolvedValue({
    ok: true,
    data: {
      profile,
      documents,
      payable_document_id: null,
      social_security_periods: periods,
    },
  } as never);
}

describe('UserPaymentDocumentsTab account details', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows bank, account type and account number for savings', async () => {
    mockProfile({});
    render(<UserPaymentDocumentsTab userId='user-1' canVoid={false} />);

    expect(await screen.findByText('Ahorros')).toBeInTheDocument();
    expect(screen.getByText('Banco')).toBeInTheDocument();
    expect(screen.getByText('Bancolombia')).toBeInTheDocument();
    expect(screen.getByText('Número de cuenta')).toBeInTheDocument();
  });

  it('shows Llave as the type, hides the bank and labels the number as Llave', async () => {
    mockProfile({
      account_type: 'bre_b',
      bank_name: null,
      account_number: '3001234567',
    });
    render(<UserPaymentDocumentsTab userId='user-1' canVoid={false} />);

    expect(await screen.findByText('3001234567')).toBeInTheDocument();
    expect(screen.getAllByText('Llave')).toHaveLength(2);
    expect(screen.queryByText('Banco')).not.toBeInTheDocument();
    expect(screen.queryByText('Número de cuenta')).not.toBeInTheDocument();
  });
});

describe('UserPaymentDocumentsTab social security periods', () => {
  const period = (overrides: Partial<SocialSecurityPeriodStatus> = {}): SocialSecurityPeriodStatus => ({
    year: 2026,
    month: 7,
    required: true,
    uploaded: false,
    proof_year: 2026,
    proof_month: 7,
    ...overrides,
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('says nothing was requested when there are no periods', async () => {
    mockProfile({});
    render(
      <MemoryRouter>
        <UserPaymentDocumentsTab userId='user-1' canVoid={false} canManagePayRate />
      </MemoryRouter>,
    );

    expect(await screen.findByText('No se ha pedido la planilla de ningún periodo.')).toBeInTheDocument();
  });

  it('lists each period with its status', async () => {
    mockProfile({}, [period(), period({ month: 6, uploaded: true }), period({ month: 5, required: false })]);
    render(
      <MemoryRouter>
        <UserPaymentDocumentsTab userId='user-1' canVoid={false} canManagePayRate />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Pendiente')).toBeInTheDocument();
    expect(screen.getByText('Cargada')).toBeInTheDocument();
    expect(screen.getByText('Ya no se pide')).toBeInTheDocument();
  });

  it('asks for the selected month and refreshes the list', async () => {
    mockProfile({});
    const ask = vi
      .spyOn(DansshipAPI.instructorPaymentsAdmin, 'setSocialSecurityRequirement')
      .mockResolvedValue({ ok: true, data: period() } as never);
    render(
      <MemoryRouter>
        <UserPaymentDocumentsTab userId='user-1' canVoid={false} canManagePayRate />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Pedir planilla' }));

    await waitFor(() => expect(ask).toHaveBeenCalledWith('user-1', expect.any(Number), expect.any(Number), true));
  });

  it('withdraws a pending request', async () => {
    mockProfile({}, [period()]);
    const ask = vi.spyOn(DansshipAPI.instructorPaymentsAdmin, 'setSocialSecurityRequirement').mockResolvedValue({
      ok: true,
      data: period({ required: false }),
    } as never);
    render(
      <MemoryRouter>
        <UserPaymentDocumentsTab userId='user-1' canVoid={false} canManagePayRate />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Dejar de pedir' }));

    await waitFor(() => expect(ask).toHaveBeenCalledWith('user-1', 2026, 7, false));
  });

  it('opens an uploaded planilla', async () => {
    mockProfile({}, [period({ uploaded: true })]);
    const view = vi.spyOn(DansshipAPI.instructorPaymentsAdmin, 'getSocialSecurityProofViewUrl').mockResolvedValue({
      ok: true,
      data: { view_url: 'https://s3.example/x', expires_in: 60 },
    } as never);
    vi.spyOn(window, 'open').mockReturnValue(null);
    render(<UserPaymentDocumentsTab userId='user-1' canVoid={false} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Ver archivo' }));

    await waitFor(() => expect(view).toHaveBeenCalledWith('user-1', 2026, 7));
  });

  it('hides the request controls without the pay rate permission', async () => {
    mockProfile({}, [period()]);
    render(<UserPaymentDocumentsTab userId='user-1' canVoid={false} />);

    await screen.findByText('Pendiente');

    expect(screen.queryByRole('button', { name: 'Pedir planilla' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dejar de pedir' })).not.toBeInTheDocument();
  });

  it('only offers the old profile file when one exists', async () => {
    mockProfile({ has_social_security: false });
    const { unmount } = render(<UserPaymentDocumentsTab userId='user-1' canVoid={false} />);

    await screen.findByText('Ahorros');
    expect(screen.queryByRole('button', { name: /archivo anterior/ })).not.toBeInTheDocument();
    unmount();

    mockProfile({ has_social_security: true });
    render(<UserPaymentDocumentsTab userId='user-1' canVoid={false} />);

    expect(await screen.findByRole('button', { name: /archivo anterior/ })).toBeInTheDocument();
  });
});

describe('UserPaymentDocumentsTab cuts of a month', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  function cuenta(overrides: Partial<PaymentDocument>): PaymentDocument {
    return {
      id: 'doc-1',
      period_year: 2026,
      period_month: 12,
      cut_number: 1,
      covered_start: '2026-12-01',
      covered_end: '2026-12-15',
      payment_type: 'hourly_classes',
      status: 'confirmed',
      total_amount: 610000,
      issued_at: '2026-12-16T14:00:00Z',
      ...overrides,
    } as PaymentDocument;
  }

  it('shows the cut in the list and in the pay and void panels', async () => {
    mockProfile({}, [], [cuenta({})]);
    render(<UserPaymentDocumentsTab userId='user-1' canVoid canProcess />);

    expect(await screen.findByText('Corte 1 · del 1 al 15')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Marcar pagada'));
    expect(screen.getByText(/pago de Diciembre 2026 \(corte 1, del 1 al 15\)/)).toBeInTheDocument();

    fireEvent.click(screen.getByText('Anular'));
    expect(screen.getByText(/la cuenta de Diciembre 2026 \(corte 1, del 1 al 15\)/)).toBeInTheDocument();
  });

  it('keeps a whole-month cuenta as before', async () => {
    mockProfile({}, [], [cuenta({ cut_number: 0, covered_start: null, covered_end: null })]);
    render(<UserPaymentDocumentsTab userId='user-1' canVoid canProcess />);

    fireEvent.click(await screen.findByText('Marcar pagada'));
    expect(screen.getByText(/pago de Diciembre 2026 y marca/)).toBeInTheDocument();
    expect(screen.queryByText(/corte/i)).not.toBeInTheDocument();
  });

  it('does not repeat the days that the proration line of a fixed amount gives', async () => {
    const component = {
      payment_type: 'fixed_amount',
      covered_start: '2026-12-01',
      covered_end: '2026-12-15',
      days_covered: 15,
      days_in_month: 31,
    };

    mockProfile(
      {},
      [],
      [
        cuenta({
          payment_type: 'fixed_amount',
          calculation_snapshot: { components: [component] } as PaymentDocument['calculation_snapshot'],
        }),
      ],
    );
    render(<UserPaymentDocumentsTab userId='user-1' canVoid={false} />);

    expect(await screen.findByText('Corte 1')).toBeInTheDocument();
    expect(screen.getByText(/del 1 al 15 de diciembre de 2026 \(15 de 31 días\)/)).toBeInTheDocument();
  });
});
