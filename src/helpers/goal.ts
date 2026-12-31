import type { GoalPayload } from '@core/api';
import type { TFunction } from 'i18next';

export const OWN_GOAL = 'other';

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** «Otra» needs its text; with no goal at all there is nothing missing. */
export const isGoalIncomplete = (goal: GoalPayload | null | undefined): boolean =>
  goal?.option === OWN_GOAL && !goal.custom_text?.trim();

export const isSameGoal = (left: GoalPayload | null | undefined, right: GoalPayload | null | undefined): boolean =>
  left?.option === right?.option && (left?.option !== OWN_GOAL || left.custom_text?.trim() === right?.custom_text);

/** Body of a goal; undefined keeps the one they have. */
export const toGoalPayload = (goal: GoalPayload | null | undefined): GoalPayload | undefined =>
  goal
    ? { option: goal.option, custom_text: goal.option === OWN_GOAL ? goal.custom_text?.trim() : undefined }
    : undefined;

/** «Vine a retarme y romper la rutina», or «Vine a» with their own words. */
export function goalSentence(t: TFunction, goal: GoalPayload): string {
  return t('profile:goal.sentence', {
    goal: lowerFirst(
      goal.option === OWN_GOAL ? (goal.custom_text ?? '') : t(`auth:onboarding.goalsOptions.${goal.option}`),
    ),
  });
}
