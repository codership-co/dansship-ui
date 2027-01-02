import { DansshipAPIError } from '@core/api';
import i18n from '@core/i18n';

/** Spanish copy of an API error: its own text when it has one, or what the screen was doing. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const key = error instanceof DansshipAPIError ? `errors:codes.${error.body?.error_code}` : '';

  return key && i18n.exists(key) ? i18n.t(key) : fallback;
}
