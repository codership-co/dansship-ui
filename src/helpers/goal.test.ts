import i18next from 'i18next';
import { describe, expect, it } from 'vitest';

import { goalSentence, isGoalIncomplete, isSameGoal, toGoalPayload } from './goal';

import '@core/i18n';

describe('goal', () => {
  it('reads as a sentence, with their own words too', () => {
    expect(goalSentence(i18next.t, { option: 'personalChallenge' })).toBe('Vine a retarme y romper la rutina');
    expect(goalSentence(i18next.t, { option: 'other', custom_text: 'Volver & bailar' })).toBe('Vine a volver & bailar');
  });

  it('needs a text only for «Otra»', () => {
    expect(isGoalIncomplete(null)).toBe(false);
    expect(isGoalIncomplete({ option: 'buildBody' })).toBe(false);
    expect(isGoalIncomplete({ option: 'other', custom_text: '  ' })).toBe(true);
  });

  it('sends nothing without a goal, and the text only for «Otra»', () => {
    expect(toGoalPayload(null)).toBeUndefined();
    expect(toGoalPayload({ option: 'buildBody', custom_text: 'x' })).toEqual({ option: 'buildBody' });
    expect(toGoalPayload({ option: 'other', custom_text: ' bailar ' })).toEqual({
      option: 'other',
      custom_text: 'bailar',
    });
  });

  it('tells a changed goal from the same one', () => {
    expect(isSameGoal(null, null)).toBe(true);
    expect(isSameGoal({ option: 'other', custom_text: 'a ' }, { option: 'other', custom_text: 'a' })).toBe(true);
    expect(isSameGoal({ option: 'other', custom_text: 'b' }, { option: 'other', custom_text: 'a' })).toBe(false);
    expect(isSameGoal({ option: 'buildBody' }, null)).toBe(false);
  });
});
