import { describe, expect, it } from 'vitest';

import { defaultPlanClassCount, filterPlansByClassCount, planClassCounts } from './plans';

import type { PublicPlan } from '@core/api';

const plan = (id: string, classes: number | null, isRecommended = false): PublicPlan => ({
  id,
  name: id,
  price: 100000,
  currency: 'COP',
  classes_included: classes,
  validity_days: 30,
  is_recommended: isRecommended,
});

const plans = [plan('dance-12', 12), plan('dance-4', 4), plan('free-12', 12, true), plan('open', null)];

describe('plan class count filter', () => {
  it('lists each class count once, ascending, without plans that have no count', () => {
    expect(planClassCounts(plans)).toEqual([4, 12]);
    expect(planClassCounts([])).toEqual([]);
  });

  it('opens on the recommended plan, or on every plan when there is none to follow', () => {
    expect(defaultPlanClassCount(plans)).toBe(12);
    expect(defaultPlanClassCount([plan('dance-4', 4)])).toBe('all');
    expect(defaultPlanClassCount([plan('open', null, true)])).toBe('all');
  });

  it('keeps the plans of the chosen count in their order, or all of them', () => {
    expect(filterPlansByClassCount(plans, 12).map(item => item.id)).toEqual(['dance-12', 'free-12']);
    expect(filterPlansByClassCount(plans, 'all')).toEqual(plans);
  });
});
