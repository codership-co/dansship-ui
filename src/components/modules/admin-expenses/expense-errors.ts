import { DansshipAPIError } from '@core/api';

import type { TFunction } from 'i18next';

/** Spanish message of an expense error, or the generic one. */
export function expenseErrorMessage(t: TFunction, error: unknown) {
  const code = error instanceof DansshipAPIError ? String(error.body.error_code) : '';

  return t(`payments:admin.expenses.errors.${code}`, { defaultValue: t('payments:admin.expenses.errors.generic') });
}
