import { describe, expect, it } from 'vitest';

import {
  normalizePaymentDocumentList,
  normalizePayrollDocumentsPage,
  type PaymentDocumentListResponse,
  type PayrollDocumentsPage,
} from './instructor-payments.models';

describe('cut fields', () => {
  it('reads a response without them as whole months', () => {
    const list = normalizePaymentDocumentList({
      months: [{ year: 2026, month: 10, documents: [{ id: 'doc-1', total_amount: '1000' }] }],
    } as unknown as PaymentDocumentListResponse);

    expect(list.months[0].cuts).toEqual([]);
    expect(list.months[0].documents[0]).toMatchObject({ cut_number: 0, covered_start: null, covered_end: null });

    const page = normalizePayrollDocumentsPage({ items: [{ id: 'doc-1' }] } as unknown as PayrollDocumentsPage);

    expect(page.items[0]).toMatchObject({ cut_number: 0, covered_start: null, covered_end: null });
  });
});
