import { DansshipAPIError } from '@core/api';

/** Same answer for every link that does not work, whatever the reason. */
export const LINK_INVALID = 'EXPENSE_CUENTA_LINK_INVALID';
export const DOCUMENT_MISMATCH = 'EXPENSE_CUENTA_DOCUMENT_MISMATCH';

export const cuentaErrorCode = (error: unknown) =>
  error instanceof DansshipAPIError ? String(error.body.error_code) : '';

export function attemptsLeft(error: unknown) {
  const details = error instanceof DansshipAPIError ? error.body.details : undefined;

  return Number((details as { attempts_left?: number } | undefined)?.attempts_left ?? 0);
}
