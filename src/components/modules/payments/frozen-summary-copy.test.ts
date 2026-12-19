import { describe, expect, it } from 'vitest';

import i18n from '@core/i18n';

function frozenSummary(classes: number, plans: number): string {
  return i18n.t('subscriptions:freeze.frozenSummary', {
    classes: i18n.t('subscriptions:freeze.frozenClassesCount', { count: classes }),
    count: plans,
  });
}

describe('frozen plans summary copy', () => {
  it('uses the singular for one class and one plan', () => {
    expect(frozenSummary(1, 1)).toBe('1 clase congelada en 1 plan.');
  });

  it('uses the plural for several classes and plans', () => {
    expect(frozenSummary(7, 1)).toBe('7 clases congeladas en 1 plan.');
    expect(frozenSummary(12, 2)).toBe('12 clases congeladas en 2 planes.');
  });
});
