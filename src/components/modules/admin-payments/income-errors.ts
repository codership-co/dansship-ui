import { DansshipAPIError } from '@core/api';

import type { TFunction } from 'i18next';

/** Spanish message of an income error, or the generic one. */
export function incomeErrorMessage(t: TFunction, error: unknown) {
  const code = error instanceof DansshipAPIError ? String(error.body.error_code) : '';

  return t(`payments:admin.income.errors.${code}`, { defaultValue: t('payments:admin.income.errors.generic') });
}
