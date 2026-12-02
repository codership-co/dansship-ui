import { HttpClient } from 'polpo-http-client';

import {
  type BillablePayment,
  type BillablePaymentsPage,
  type BillablePaymentsQuery,
  type CreateInvoicePayload,
  type ElectronicInvoice,
  type ElectronicInvoicesPage,
  type ElectronicInvoicesQuery,
  type VoidInvoicePayload,
  normalizeBillablePayment,
  normalizeBillablePaymentsPage,
  normalizeInvoice,
  normalizeInvoicesPage,
} from './electronic-invoices.models';

import { DansshipAPIError } from '@core/api';

const BASE = '/admin/invoicing';

export class ElectronicInvoicesAdminAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async listPayments(query: BillablePaymentsQuery, page: number, pageSize: number) {
    const params: Record<string, string> = { page: String(page), page_size: String(pageSize) };

    if (query.q) params.q = query.q;

    if (query.status) params.status = query.status;

    if (query.user_id) params.user_id = query.user_id;

    if (query.month) {
      const [year, month] = query.month.split('-');

      params.year = year;
      params.month = String(Number(month));
    }

    return this.httpClient.callNoError<BillablePaymentsPage>(
      { path: `${BASE}/payments`, method: 'GET', params },
      normalizeBillablePaymentsPage,
    );
  }

  async excludePayment(paymentIntentId: string, reason: string) {
    return this.httpClient.callNoError<BillablePayment, { reason: string }>(
      { path: `${BASE}/payments/${paymentIntentId}/exclusion`, method: 'POST', data: { reason } },
      normalizeBillablePayment,
    );
  }

  async removeExclusion(paymentIntentId: string) {
    return this.httpClient.callNoError<BillablePayment>(
      { path: `${BASE}/payments/${paymentIntentId}/exclusion`, method: 'DELETE' },
      normalizeBillablePayment,
    );
  }

  async listInvoices(query: ElectronicInvoicesQuery, page: number, pageSize: number) {
    const params: Record<string, string> = { page: String(page), page_size: String(pageSize) };

    if (query.q) params.q = query.q;

    if (query.status) params.status = query.status;

    return this.httpClient.callNoError<ElectronicInvoicesPage>(
      { path: `${BASE}/invoices`, method: 'GET', params },
      normalizeInvoicesPage,
    );
  }

  async getInvoice(invoiceId: string) {
    return this.httpClient.callNoError<ElectronicInvoice>(
      { path: `${BASE}/invoices/${invoiceId}`, method: 'GET' },
      normalizeInvoice,
    );
  }

  async createInvoice(payload: CreateInvoicePayload) {
    return this.httpClient.callNoError<ElectronicInvoice, CreateInvoicePayload>(
      { path: `${BASE}/invoices`, method: 'POST', data: payload },
      normalizeInvoice,
    );
  }

  async voidInvoice(invoiceId: string, payload: VoidInvoicePayload) {
    return this.httpClient.callNoError<ElectronicInvoice, VoidInvoicePayload>(
      { path: `${BASE}/invoices/${invoiceId}/void`, method: 'POST', data: payload },
      normalizeInvoice,
    );
  }
}
