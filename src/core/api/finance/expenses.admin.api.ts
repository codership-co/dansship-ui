import { HttpClient } from 'polpo-http-client';

import { downloadCsvFile } from '../common/download-csv';
import { uploadFileWithPresignedRetry } from '../common/put-file-to-presigned-url';

import { DansshipAPIError, type PresignedUrlResponse } from '@core/api';

import type {
  CompanyPayeeInput,
  CuentaLink,
  ExpenseDetail,
  ExpenseOptions,
  ExpensePage,
  ExpensePayload,
  ExpensePaymentPayload,
  ExpenseQuery,
  ExpenseType,
  Payee,
  PersonPayeeCreate,
  PersonPayeeData,
} from './expenses.models';

const BASE = '/admin/finance';

type ViewUrl = { view_url: string };

function toParams({ month, ...query }: ExpenseQuery, extra: Record<string, number> = {}) {
  const [year, monthNumber] = month?.split('-') ?? [];
  const values = { ...query, year, month: monthNumber ? Number(monthNumber) : undefined, ...extra };

  return Object.fromEntries(
    Object.entries(values)
      .filter(([, value]) => value !== undefined && value !== '')
      .map(([key, value]) => [key, String(value)]),
  );
}

// Decimals arrive as strings.
const toRow = <T extends { amount: number }>(row: T): T => ({ ...row, amount: Number(row.amount) });

export class ExpensesAdminAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async getOptions() {
    return this.httpClient.callNoError<ExpenseOptions>({ path: `${BASE}/expenses/options`, method: 'GET' });
  }

  async createType(payload: Pick<ExpenseType, 'name'>) {
    return this.httpClient.callNoError<ExpenseType, typeof payload>({
      path: `${BASE}/expense-types`,
      method: 'POST',
      data: payload,
    });
  }

  async updateType(id: string, payload: Pick<ExpenseType, 'is_active'>) {
    return this.httpClient.callNoError<ExpenseType, typeof payload>({
      path: `${BASE}/expense-types/${id}`,
      method: 'PATCH',
      data: payload,
    });
  }

  /** Uploads a support, a receipt or a payee's document and returns its key. */
  async uploadFile(file: File) {
    return uploadFileWithPresignedRetry(
      file,
      () =>
        this.httpClient.call<PresignedUrlResponse, { content_type: string }>({
          path: `${BASE}/expenses/files/upload-url`,
          method: 'POST',
          data: { content_type: file.type },
        }),
      async fileKey => fileKey,
    );
  }

  async searchPayees(q: string) {
    return this.httpClient.callNoError<Array<Payee>>({ path: `${BASE}/payees`, method: 'GET', params: { q } });
  }

  async createPerson(payload: PersonPayeeCreate) {
    return this.httpClient.callNoError<{ payee: Payee; created: boolean }, PersonPayeeCreate>({
      path: `${BASE}/payees/people`,
      method: 'POST',
      data: payload,
    });
  }

  async updatePerson(id: string, payload: PersonPayeeData) {
    return this.httpClient.callNoError<Payee, PersonPayeeData>({
      path: `${BASE}/payees/people/${id}`,
      method: 'PUT',
      data: payload,
    });
  }

  async createCompany(payload: CompanyPayeeInput) {
    return this.httpClient.callNoError<Payee, CompanyPayeeInput>({
      path: `${BASE}/payees/companies`,
      method: 'POST',
      data: payload,
    });
  }

  async updateCompany(id: string, payload: CompanyPayeeInput) {
    return this.httpClient.callNoError<Payee, CompanyPayeeInput>({
      path: `${BASE}/payees/companies/${id}`,
      method: 'PUT',
      data: payload,
    });
  }

  async list(query: ExpenseQuery, page: number, pageSize: number) {
    return this.httpClient.callNoError<ExpensePage>(
      { path: `${BASE}/expenses`, method: 'GET', params: toParams(query, { page, page_size: pageSize }) },
      data => ({
        ...data,
        items: data.items.map(item =>
          item.kind === 'expense' ? { ...toRow(item), paid_amount: Number(item.paid_amount) } : toRow(item),
        ),
        summary: {
          ...data.summary,
          owed: Number(data.summary.owed),
          to_reimburse: Number(data.summary.to_reimburse),
          spent: Number(data.summary.spent),
        },
      }),
    );
  }

  /** Downloads the rows that add up to the spent total of the same filters. */
  async download(query: ExpenseQuery) {
    await downloadCsvFile(
      `${BASE}/expenses.csv`,
      query.month ? `gastos_${query.month}.csv` : 'gastos.csv',
      toParams(query),
    );
  }

  async get(id: string) {
    return this.httpClient.callNoError<ExpenseDetail>({ path: `${BASE}/expenses/${id}`, method: 'GET' }, data => ({
      ...toRow(data),
      paid_amount: Number(data.paid_amount),
      remaining: Number(data.remaining),
      payments: data.payments.map(toRow),
    }));
  }

  async register(payload: ExpensePayload) {
    return this.httpClient.callNoError<{ id: string }, ExpensePayload>({
      path: `${BASE}/expenses`,
      method: 'POST',
      data: payload,
    });
  }

  async attachSupport(id: string, fileKey: string) {
    return this.httpClient.callNoError<void, { file_key: string }>({
      path: `${BASE}/expenses/${id}/support`,
      method: 'PUT',
      data: { file_key: fileKey },
    });
  }

  /** A new link to sign the cuenta de cobro; the previous one stops working. */
  async createCuentaLink(id: string, sendEmail: boolean) {
    return this.httpClient.callNoError<CuentaLink, { send_email: boolean }>({
      path: `${BASE}/expenses/${id}/cuenta-link`,
      method: 'POST',
      data: { send_email: sendEmail },
    });
  }

  async confirmAccountChange(changeId: string) {
    return this.httpClient.callNoError<void>({
      path: `${BASE}/payees/account-changes/${changeId}/confirm`,
      method: 'POST',
    });
  }

  async getRutUrl(userId: string) {
    return this.httpClient.callNoError<ViewUrl>({ path: `${BASE}/payees/people/${userId}/files/rut`, method: 'GET' });
  }

  async voidExpense(id: string, reason: string) {
    return this.voidAt(`${BASE}/expenses/${id}/void`, reason);
  }

  async pay(id: string, payload: ExpensePaymentPayload) {
    return this.httpClient.callNoError<{ id: string }, ExpensePaymentPayload>({
      path: `${BASE}/expenses/${id}/payments`,
      method: 'POST',
      data: payload,
    });
  }

  async reimburse(paymentId: string, payload: Pick<ExpensePaymentPayload, 'paid_on' | 'receipt_file_key'>) {
    return this.httpClient.callNoError<void, typeof payload>({
      path: `${BASE}/expense-payments/${paymentId}/reimburse`,
      method: 'POST',
      data: payload,
    });
  }

  async voidPayment(paymentId: string, reason: string) {
    return this.voidAt(`${BASE}/expense-payments/${paymentId}/void`, reason);
  }

  async getSupportUrl(id: string) {
    return this.httpClient.callNoError<ViewUrl>({ path: `${BASE}/expenses/${id}/support`, method: 'GET' });
  }

  async getPaymentFileUrl(paymentId: string, kind: 'receipt' | 'reimbursement') {
    return this.httpClient.callNoError<ViewUrl>({
      path: `${BASE}/expense-payments/${paymentId}/files/${kind}`,
      method: 'GET',
    });
  }

  private async voidAt(path: string, reason: string) {
    return this.httpClient.callNoError<void, { reason: string }>({ path, method: 'POST', data: { reason } });
  }
}
