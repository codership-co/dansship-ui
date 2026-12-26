import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PaymentMonthsList } from './payment-months-list';

import '@core/i18n';
import { formatPrice } from '@helpers';

import type { PaymentDocument, PaymentMonthCut, PaymentMonthSummary } from '@core/api';

function document(overrides: Partial<PaymentDocument>): PaymentDocument {
  return {
    id: 'doc',
    status: 'issued',
    total_amount: 0,
    void_reason: null,
    dispute_reason: null,
    ...overrides,
  } as PaymentDocument;
}

function month(documents: Array<PaymentDocument>, overrides: Partial<PaymentMonthSummary> = {}): PaymentMonthSummary {
  return {
    year: 2026,
    month: 7,
    status: 'paid',
    missing_requirements: [],
    social_security: null,
    issued_document: documents[0] ?? null,
    documents,
    total_amount: null,
    can_generate: false,
    cuts: [],
    ...overrides,
  };
}

function compact(value: string) {
  return value.replace(/\s/g, '');
}

function accountLine(index: number, status: string, amount: number) {
  const expected = compact(`Cuenta ${index} · ${status} · ${formatPrice(amount, 'COP')}`);

  return (_content: string, node: Element | null) =>
    node?.childElementCount === 0 && compact(node.textContent ?? '') === expected;
}

function standalonePrice(amount: number) {
  const expected = compact(formatPrice(amount, 'COP'));

  return (_content: string, node: Element | null) =>
    node?.childElementCount === 0 && compact(node.textContent ?? '') === expected;
}

const actions = {
  isGenerating: false,
  isConfirming: false,
  isOpeningDocument: false,
  onGenerate: vi.fn(),
  onConfirm: vi.fn(),
  onDispute: vi.fn(),
  onDownload: vi.fn(),
};

describe('PaymentMonthsList month total', () => {
  afterEach(() => {
    cleanup();
  });

  it('keeps a voided account visible and leaves it out of the month total', () => {
    const issued = document({
      id: 'issued',
      status: 'issued',
      total_amount: 80000,
    });
    const voided = document({
      id: 'voided',
      status: 'voided',
      total_amount: 20000,
      void_reason: 'dato errado',
    });

    render(<PaymentMonthsList months={[month([issued, voided], { total_amount: 80000 })]} {...actions} />);

    expect(screen.getAllByText(standalonePrice(80000))).toHaveLength(2);
    expect(screen.queryByText(standalonePrice(100000))).not.toBeInTheDocument();
    expect(screen.getAllByText(accountLine(2, 'Anulado', 20000))).toHaveLength(2);
    expect(screen.getAllByText('Anulado: dato errado')).toHaveLength(2);
  });

  it('shows an empty total when every account in the month is voided', () => {
    const voided = document({
      id: 'voided',
      status: 'voided',
      total_amount: 20000,
      void_reason: 'dato errado',
    });

    render(<PaymentMonthsList months={[month([voided])]} {...actions} />);

    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(screen.getAllByText(accountLine(1, 'Anulado', 20000))).toHaveLength(2);
    expect(screen.getAllByText('Anulado: dato errado')).toHaveLength(2);
  });

  it('shows the mixed label and the partial-day line', () => {
    const mixed = document({
      id: 'mixed',
      status: 'issued',
      payment_type: 'mixed',
      total_amount: 1100000,
      calculation_snapshot: {
        components: [
          {
            payment_type: 'fixed_amount',
            covered_start: '2026-11-01',
            covered_end: '2026-11-15',
            days_covered: 15,
            days_in_month: 30,
          },
        ],
      },
    });

    render(<PaymentMonthsList months={[month([mixed], { month: 11 })]} {...actions} />);

    expect(screen.getAllByText('Fijo y por horas')).toHaveLength(2);
    expect(screen.getAllByText('Período cubierto: del 1 al 15 de noviembre de 2026 (15 de 30 días).')).toHaveLength(2);
  });

  it('shows neither the mixed label nor a partial-day line for a full month', () => {
    const full = document({
      id: 'full',
      status: 'paid',
      payment_type: 'fixed_amount',
      total_amount: 1800000,
      calculation_snapshot: {
        components: [
          {
            payment_type: 'fixed_amount',
            covered_start: '2026-07-01',
            covered_end: '2026-07-31',
            days_covered: 31,
            days_in_month: 31,
          },
        ],
      },
    });

    render(<PaymentMonthsList months={[month([full])]} {...actions} />);

    expect(screen.queryByText('Fijo y por horas')).not.toBeInTheDocument();
    expect(screen.queryByText(/Período cubierto/)).not.toBeInTheDocument();
  });
});

describe('PaymentMonthsList cuts of a month', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  const first: PaymentMonthCut = {
    number: 1,
    start_date: '2026-12-01',
    end_date: '2026-12-15',
    available_from: '2026-12-16',
    state: 'available',
    waiting_for: null,
    waiting_cut: null,
  };
  const second: PaymentMonthCut = {
    ...first,
    number: 2,
    start_date: '2026-12-16',
    end_date: '2026-12-31',
    available_from: '2026-12-24',
    state: 'upcoming',
  };
  const firstDocument = document({
    id: 'cut-1',
    total_amount: 610000,
    payment_type: 'hourly_classes',
    cut_number: 1,
    covered_start: '2026-12-01',
    covered_end: '2026-12-15',
  });

  function renderDecember(
    cuts: Array<PaymentMonthCut>,
    documents: Array<PaymentDocument> = [],
    overrides: Partial<PaymentMonthSummary> = {},
  ) {
    render(
      <PaymentMonthsList
        months={[month(documents, { month: 12, status: 'available', cuts, ...overrides })]}
        {...actions}
      />,
    );
  }

  it('offers the open cut and says when the next one opens', () => {
    renderDecember([first, second], [], { can_generate: true });

    expect(screen.getAllByText('Del 1 al 15 de diciembre · Disponible')).toHaveLength(2);
    expect(screen.getAllByText('Puedes generar la cuenta de cobro del 1 al 15 de diciembre.')).toHaveLength(2);
    expect(screen.getAllByText('Del 16 al 31 de diciembre · Se abre el 24 de diciembre')).toHaveLength(2);
    // One button per layout, and none from the whole-month block.
    expect(screen.getAllByText('Generar')).toHaveLength(2);
    expect(screen.queryByText(/ya cerrado/)).not.toBeInTheDocument();
    expect(screen.queryByText(/mes en curso/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByText('Generar')[0]);
    expect(actions.onGenerate).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['generate', 'Primero genera y confirma la cuenta del 1 al 15 de diciembre.'],
    ['confirm', 'Primero confirma la cuenta del 1 al 15 de diciembre.'],
    [
      'dispute',
      'Podrás generarla cuando el equipo resuelva tu desacuerdo con la cuenta del 1 al 15 de diciembre y la confirmes.',
    ],
  ] as const)('explains a cut that waits to %s the previous one', (waiting, note) => {
    renderDecember(
      [
        { ...first, state: 'issued' },
        { ...second, state: 'waiting', waiting_for: waiting, waiting_cut: 1 },
      ],
      [firstDocument],
      { status: 'issued' },
    );

    expect(screen.getAllByText('Del 16 al 31 de diciembre · Pendiente')).toHaveLength(2);
    expect(screen.getAllByText(note)).toHaveLength(2);
    expect(screen.queryByText('Generar')).not.toBeInTheDocument();
    // The issued cut is its document, not another row.
    expect(screen.queryByText(/^Del 1 al 15/)).not.toBeInTheDocument();
    expect(screen.getAllByText('Período cubierto: del 1 al 15 de diciembre de 2026.')).toHaveLength(2);
  });

  it('says what is missing after the first cuenta, when the month status is the one of that cuenta', () => {
    renderDecember(
      [
        { ...first, state: 'issued' },
        { ...second, state: 'available' },
      ],
      [{ ...firstDocument, status: 'confirmed' }],
      { status: 'confirmed', missing_requirements: ['signature'], can_generate: false },
    );

    expect(screen.getAllByText('Del 16 al 31 de diciembre · Faltan documentos')).toHaveLength(2);
    expect(screen.getAllByText('Falta: firma. Completa tus documentos arriba para generar esta cuenta.')).toHaveLength(
      2,
    );
    expect(screen.queryByText('Generar')).not.toBeInTheDocument();
  });

  it('says a cut has nothing to bill', () => {
    renderDecember([{ ...first, state: 'nothing_to_bill' }, second], [], { status: 'in_progress' });

    expect(screen.getAllByText('Del 1 al 15 de diciembre · Nada por cobrar')).toHaveLength(2);
    expect(screen.getAllByText('No tienes clases ni adicionales pendientes en estos días.')).toHaveLength(2);
    expect(screen.queryByText('Mes en curso')).not.toBeInTheDocument();
  });

  it('shows the covered days once for a fixed amount', () => {
    renderDecember(
      [{ ...first, state: 'issued' }, second],
      [
        {
          ...firstDocument,
          payment_type: 'fixed_amount',
          calculation_snapshot: {
            components: [
              {
                payment_type: 'fixed_amount',
                covered_start: '2026-12-01',
                covered_end: '2026-12-15',
                days_covered: 15,
                days_in_month: 31,
              },
            ],
          },
        } as PaymentDocument,
      ],
      { status: 'issued' },
    );

    expect(screen.getAllByText(/Período cubierto/)).toHaveLength(2);
    expect(screen.getAllByText(/\(15 de 31 días\)/)).toHaveLength(2);
  });
});

describe('PaymentMonthsList social security proof', () => {
  afterEach(() => {
    cleanup();
  });

  it('keeps the planilla out of the month rows (it lives in its own section)', () => {
    const summary = month([], {
      status: 'blocked',
      missing_requirements: ['social_security'],
      social_security: {
        year: 2026,
        month: 7,
        required: true,
        uploaded: false,
        proof_year: 2026,
        proof_month: 7,
      },
    });

    const { container } = render(<PaymentMonthsList months={[summary]} {...actions} />);

    expect(container.querySelector('input[type=file]')).toBeNull();
    expect(screen.queryByText(/Planilla de seguridad social de/)).not.toBeInTheDocument();
  });
});
