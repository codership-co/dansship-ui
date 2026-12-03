import { DansshipAPIError } from '@core/api';

import type { TFunction } from 'i18next';

/** Spanish message of an invoicing error, or the generic one. */
export function invoicingErrorMessage(t: TFunction, error: unknown) {
  const code = error instanceof DansshipAPIError ? String(error.body.error_code) : '';

  return t(`admin:invoicing.errors.${code}`, { defaultValue: t('admin:invoicing.errors.generic') });
}
