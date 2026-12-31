/** Why the person dances (ADR-093). `other` goes with their own words. */
export type GoalOption = 'buildBody' | 'reduceStress' | 'personalChallenge' | 'joinCommunity' | 'other';

export interface GoalPayload {
  option: GoalOption;
  custom_text?: string | null;
}

export interface PersonGoal {
  option: GoalOption;
  custom_text: string | null;
  started_at: string;
}

export interface GoalHistoryItem {
  /** Several only when they were marked at registration, before the single goal. */
  options: Array<string>;
  custom_text: string | null;
  started_at: string;
  /** Null on the current goal. */
  ended_at: string | null;
  from_registration: boolean;
}

export interface GoalOptions {
  options: Array<GoalOption>;
  custom_text_max_length: number;
}
