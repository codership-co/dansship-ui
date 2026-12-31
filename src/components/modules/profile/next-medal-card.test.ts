import { describe, expect, it } from 'vitest';

import { nextMedal } from './next-medal-card';

import type { RewardMedal, RewardSummary } from '@core/api';

const medal = (code: string, metric: RewardMedal['metric'], current: number, target: number, is_awarded = false) =>
  ({ code, metric, current, target, is_awarded }) as RewardMedal;

const next = (medals: Array<RewardMedal>, isTeam = false) =>
  nextMedal({ medals, team: (isTeam ? {} : null) as RewardSummary['team'] })?.code ?? null;

describe('nextMedal', () => {
  const medals = [
    medal('c100', 'classes_attended', 36, 100),
    medal('c50', 'classes_attended', 36, 50),
    medal('c10', 'classes_attended', 10, 10, true),
    medal('m6', 'months_in_dansship', 5, 6),
    medal('t100', 'classes_taught', 96, 100),
  ];

  it('is the closest class medal, taught classes for the team', () => {
    expect(next(medals)).toBe('c50');
    expect(next(medals, true)).toBe('t100');
  });

  it('falls back to the closest of the others, or none', () => {
    expect(next([medal('c10', 'classes_attended', 10, 10, true), medals[3]])).toBe('m6');
    expect(next([medal('c10', 'classes_attended', 10, 10, true)])).toBeNull();
  });
});
