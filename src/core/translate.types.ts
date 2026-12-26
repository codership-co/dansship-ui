/**
 * What a helper needs from `useTranslation`'s `t`.
 *
 * Two signatures instead of an optional parameter: since i18next 27 `t` is not
 * assignable to `(key, options?) => string`.
 */
export interface Translate {
  (key: string): string;
  (key: string, options: Record<string, unknown>): string;
}
