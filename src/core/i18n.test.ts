import { describe, expect, it } from 'vitest';

import i18n from './i18n';

const sources = import.meta.glob(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}'], {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

const LITERAL_KEY = /\bt\(\s*(['"])([\w:.-]+)\1/g;
const DECLARED_NAMESPACE = /useTranslation\(\s*'(\w+)'/g;
const PLURAL_SUFFIXES = ['', '_one', '_many', '_other'];

function exists(key: string, namespaces: Array<string>): boolean {
  return PLURAL_SUFFIXES.some(suffix => i18n.exists(`${key}${suffix}`, { ns: namespaces, lng: 'es' }));
}

describe('Spanish copy', () => {
  // A missing key is silent: the screen shows the English default, or the key itself.
  it('has a text for every literal key used in the app', () => {
    const missing = Object.entries(sources).flatMap(([file, source]) => {
      const declared = [...source.matchAll(DECLARED_NAMESPACE)].map(match => match[1]);
      const namespaces = [...declared, 'common'];

      return [...source.matchAll(LITERAL_KEY)]
        .map(match => match[2])
        .filter(key => !exists(key, namespaces))
        .map(key => `${file} ${key}`);
    });

    expect(missing).toEqual([]);
  });
});
