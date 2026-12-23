import type { PublicPlan } from '@core/api';

const SYSTEM_PLAN_I18N_KEYS: Record<string, string> = {
  SYSTEM_TRIAL_CLASS: 'subscriptions:systemPlans.trialClass',
  'Clase de prueba': 'subscriptions:systemPlans.trialClass',
  SYSTEM_INSTRUCTOR_CLASS: 'subscriptions:systemPlans.instructorClass',
  'Clases de instructor': 'subscriptions:systemPlans.instructorClass',
};

/** Maps internal system plan codes to localized display names. */
export function resolvePlanDisplayName(name: string, t: (key: string) => string): string {
  const i18nKey = SYSTEM_PLAN_I18N_KEYS[name];

  return i18nKey ? t(i18nKey) : name;
}

/** A number of classes a month, or every plan. */
export type PlanClassCount = number | 'all';

/** Distinct class counts of the given plans, ascending. Plans without a count are only reachable through "all". */
export function planClassCounts(plans: Array<PublicPlan>): Array<number> {
  const counts = plans.map(plan => plan.classes_included).filter(count => count !== null);

  return [...new Set(counts)].sort((a, b) => a - b);
}

/** The filter opens on the recommended plan's class count, or on every plan when none is recommended (ADR-079). */
export function defaultPlanClassCount(plans: Array<PublicPlan>): PlanClassCount {
  return plans.find(plan => plan.is_recommended)?.classes_included ?? 'all';
}

export function filterPlansByClassCount(plans: Array<PublicPlan>, classCount: PlanClassCount): Array<PublicPlan> {
  return classCount === 'all' ? plans : plans.filter(plan => plan.classes_included === classCount);
}
