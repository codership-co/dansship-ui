import { HttpClient } from 'polpo-http-client';

import { downloadCsvFile } from '../common/download-csv';
import { uploadFileWithPresignedRetry } from '../common/put-file-to-presigned-url';

import { DansshipAPIError, type PresignedUrlResponse } from '@core/api';

import type { IncomeExportQuery, IncomeType, OtherIncomeOptions, OtherIncomePayload } from './finance.models';

const BASE = '/admin/finance';

export class FinanceAdminAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async listIncomeTypes() {
    return this.httpClient.callNoError<Array<IncomeType>>({ path: `${BASE}/income-types`, method: 'GET' });
  }

  async createIncomeType(payload: Pick<IncomeType, 'name' | 'is_invoiceable'>) {
    return this.httpClient.callNoError<IncomeType, typeof payload>({
      path: `${BASE}/income-types`,
      method: 'POST',
      data: payload,
    });
  }

  async updateIncomeType(id: string, payload: Partial<Pick<IncomeType, 'is_invoiceable' | 'is_active'>>) {
    return this.httpClient.callNoError<IncomeType, typeof payload>({
      path: `${BASE}/income-types/${id}`,
      method: 'PATCH',
      data: payload,
    });
  }

  async getOtherIncomeOptions() {
    return this.httpClient.callNoError<OtherIncomeOptions>(
      { path: `${BASE}/other-income/options`, method: 'GET' },
      // Decimals arrive as strings.
      data => ({
        ...data,
        bold_charges: data.bold_charges.map(charge => ({ ...charge, amount: Number(charge.amount) })),
      }),
    );
  }

  /** Uploads the receipt of an income not registered yet and returns its key. */
  async uploadProof(file: File) {
    return uploadFileWithPresignedRetry(
      file,
      () =>
        this.httpClient.call<PresignedUrlResponse, { content_type: string }>({
          path: `${BASE}/other-income/proof-upload-url`,
          method: 'POST',
          data: { content_type: file.type },
        }),
      async fileKey => fileKey,
    );
  }

  async registerOtherIncome(payload: OtherIncomePayload) {
    return this.httpClient.callNoError<{ id: string }, OtherIncomePayload>({
      path: `${BASE}/other-income`,
      method: 'POST',
      data: payload,
    });
  }

  async voidOtherIncome(paymentId: string, reason: string) {
    return this.httpClient.callNoError<void, { reason: string }>({
      path: `${BASE}/other-income/${paymentId}/void`,
      method: 'POST',
      data: { reason },
    });
  }

  /** Downloads the rows that add up to the income total of the same filters. */
  async downloadIncome({ month, ...query }: IncomeExportQuery) {
    const [year, monthNumber] = month?.split('-') ?? [];

    await downloadCsvFile(`${BASE}/income.csv`, month ? `ingresos_${month}.csv` : 'ingresos.csv', {
      ...query,
      year,
      month: monthNumber ? String(Number(monthNumber)) : undefined,
    });
  }
}
