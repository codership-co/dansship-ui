import { HttpClient } from 'polpo-http-client';

import { postFileToPresignedForm } from '../common/put-file-to-presigned-url';

import { DansshipAPIError } from '@core/api';

import type { CuentaFileKind, CuentaLinkAccess, CuentaLinkView, CuentaSignPayload } from './expense-cuentas.models';

const BASE = '/expense-cuentas';

/** Public page to sign a cuenta de cobro. Everything goes in the body, so no address keeps it. */
export class ExpenseCuentasAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async open(access: CuentaLinkAccess) {
    return this.httpClient.callNoError<CuentaLinkView, CuentaLinkAccess>(
      { path: `${BASE}/open`, method: 'POST', data: access },
      // Decimals arrive as strings.
      data => ({ ...data, amount: Number(data.amount) }),
    );
  }

  /** Uploads a file and returns its key. It can never be opened from the link. */
  async uploadFile(access: CuentaLinkAccess, kind: CuentaFileKind, file: File) {
    const target = await this.httpClient.call<
      { upload_url: string; fields: Record<string, string>; file_key: string },
      CuentaLinkAccess & { kind: CuentaFileKind; content_type: string }
    >({
      path: `${BASE}/files/upload-url`,
      method: 'POST',
      data: { ...access, kind, content_type: file.type },
    });

    if (!target) throw new Error('Failed to get upload url');

    await postFileToPresignedForm(file, target.upload_url, target.fields);

    return target.file_key;
  }

  async sign(payload: CuentaSignPayload) {
    return this.httpClient.callNoError<void, CuentaSignPayload>({
      path: `${BASE}/sign`,
      method: 'POST',
      data: payload,
    });
  }

  async disagree(payload: CuentaLinkAccess & { reason: string }) {
    return this.httpClient.callNoError<void, typeof payload>({
      path: `${BASE}/disagree`,
      method: 'POST',
      data: payload,
    });
  }
}
