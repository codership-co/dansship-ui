import { describe, expect, it } from 'vitest';

import {
  medalName,
  medalText,
  movementText,
  newMedalDetail,
  nextLevelText,
  noticeText,
  redemptionStatusText,
  rewardErrorText,
} from './reward-text';

import i18n from '@core/i18n';

import type { NewRewardMedal, RewardMedal, RewardMovement } from '@core/api';

const t = i18n.getFixedT('es');

const movement = (extra: Partial<RewardMovement>): RewardMovement => ({
  id: 'm1',
  entry_type: 'earn',
  reason: 'class_attended',
  points: 10,
  detail: 'Salsa',
  redemption_kind: null,
  medal_level: null,
  season_year: 2027,
  person_name: null,
  occurred_at: '2027-03-10T23:00:00Z',
  ...extra,
});

const medal = (extra: Partial<RewardMedal>): RewardMedal => ({
  code: 'classes_50',
  name: '50 clases',
  metric: 'classes_attended',
  period: 'unlimited',
  edition: null,
  level: 'gold',
  has_podium: false,
  shape: 'circle',
  image_url: null,
  image_sizes: null,
  levels_won: [],
  current: 36,
  target: 50,
  is_awarded: false,
  awarded_on: null,
  ...extra,
});

describe('movementText', () => {
  it.each([
    [{}, 'Asististe a Salsa'],
    [{ person_name: 'Sara' }, 'Sara asistió a Salsa'],
    [{ reason: 'streak', detail: '8' }, '8 semanas seguidas'],
    [{ reason: 'late_cancel', detail: 'Bachata' }, 'Avisaste que no venías a Bachata'],
    [{ reason: 'early_renewal', detail: null }, 'Renovaste antes del vencimiento'],
    [{ reason: 'medal', detail: 'Constancia', medal_level: 'bronze' }, 'Ganaste la medalla Constancia · Bronce'],
    [{ reason: 'medal', detail: 'Fundadora', person_name: 'Sara' }, 'Sara ganó la medalla Fundadora'],
    [{ entry_type: 'reversal', points: -10 }, 'Corrección: Asististe a Salsa'],
    [{ entry_type: 'redeem', reason: 'redemption', redemption_kind: 'merch', detail: 'Termo' }, 'Termo'],
    [
      { entry_type: 'refund', reason: 'redemption', redemption_kind: 'merch', detail: 'Termo' },
      'Canje cancelado: Termo',
    ],
    [{ entry_type: 'expire', reason: 'expiry', season_year: 2027 }, 'Vencieron tus puntos de 2027'],
  ] as Array<[Partial<RewardMovement>, string]>)('names %o', (extra, expected) => {
    expect(movementText(t, movement(extra))).toBe(expected);
  });

  it.each([
    [{}, 'Asistió a Salsa'],
    [{ entry_type: 'reversal', points: -10 }, 'Corrección: Asistió a Salsa'],
    [{ entry_type: 'expire', reason: 'expiry', season_year: 2027 }, 'Vencieron los puntos de 2027'],
  ] as Array<[Partial<RewardMovement>, string]>)('speaks about the person in the admin %o', (extra, expected) => {
    expect(movementText(t, movement(extra), 'admin')).toBe(expected);
  });
});

describe('medals', () => {
  it('shows the progress until it is reached, then when', () => {
    expect(medalText(t, medal({}), true)).toBe('36 de 50 clases');
    expect(medalText(t, medal({ is_awarded: true, awarded_on: '2027-04-02' }), true)).toBe(
      'La lograste en abril de 2027.',
    );
    expect(medalText(t, medal({ is_awarded: true, awarded_on: '2027-04-02' }), false)).toBe(
      'La logró en abril de 2027.',
    );
  });

  it('adds the year to a yearly medal', () => {
    expect(medalName(t, medal({ name: 'Constancia', edition: 2027 }))).toBe('Constancia 2027');
  });

  it('names the month and the next level of one that restarts every month', () => {
    const running = medal({
      name: 'Constancia',
      period: 'month',
      level: 'silver',
      has_podium: true,
      current: 4,
      target: 8,
    });

    expect(medalName(t, running, '2027-06-08')).toBe('Constancia de junio');
    expect(medalText(t, running, true)).toBe('4 de 8 clases para plata');
  });

  it('counts how many times each level was won', () => {
    const won = medal({
      name: 'Constancia',
      period: 'month',
      level: 'silver',
      has_podium: true,
      is_awarded: true,
      awarded_on: '2027-06-08',
      levels_won: [
        { level: 'bronze', times: 3 },
        { level: 'silver', times: 1 },
      ],
    });

    expect(medalName(t, won)).toBe('Constancia');
    expect(medalText(t, won, true)).toBe('Bronce 3 veces · Plata 1 vez');
    expect(medalText(t, { ...won, has_podium: false, levels_won: [{ level: 'gold', times: 2 }] }, false)).toBe(
      'La ganó 2 veces.',
    );
    expect(medalText(t, { ...won, levels_won: [{ level: 'silver', times: 1 }] }, true)).toBe(
      'Plata. La lograste en junio de 2027.',
    );
  });

  const fresh = (extra: Partial<NewRewardMedal> = {}): NewRewardMedal => ({
    award_id: 'a1',
    person_name: null,
    name: 'Constancia',
    metric: 'classes_attended',
    period: 'month',
    level: 'bronze',
    has_podium: true,
    shape: 'star',
    image_url: null,
    image_sizes: null,
    message: '¡Un paso a la vez también te lleva lejos!',
    points: 10,
    awarded_on: '2027-06-08',
    next_level: { level: 'silver', current: 4, target: 8 },
    can_share: true,
    referral_code: null,
    ...extra,
  });

  it('says what was won and how to reach the next level', () => {
    expect(newMedalDetail(t, fresh())).toBe('Bronce · Junio de 2027');
    expect(newMedalDetail(t, fresh({ period: 'once', has_podium: false, level: 'gold' }))).toBe('');
    expect(nextLevelText(t, fresh())).toBe('Con 4 clases más este mes llegas a plata.');
    expect(
      nextLevelText(
        t,
        fresh({
          person_name: 'Sara',
          period: 'unlimited',
          metric: 'months_in_dansship',
          next_level: { level: 'gold', current: 11, target: 12 },
        }),
      ),
    ).toBe('Con 1 mes más con plan llega a oro.');
    expect(nextLevelText(t, fresh({ next_level: null }))).toBeNull();
  });
});

describe('redemptionStatusText', () => {
  it('reads the deadline in Bogota, not in UTC', () => {
    // 04:59 UTC on July 9 is still July 8 in Bogota.
    expect(redemptionStatusText(t, { status: 'available', status_at: '2027-07-09T04:59:59Z' })).toBe(
      'Úsala antes de que termine el 8 de julio de 2027',
    );
  });

  it('works without a date and has its own wording for the admin', () => {
    expect(redemptionStatusText(t, { status: 'used', status_at: null })).toBe('Usada');
    expect(redemptionStatusText(t, { status: 'pending_pickup', status_at: null }, 'admin')).toBe('Por recoger');
  });
});

describe('noticeText and rewardErrorText', () => {
  it('uses hours only for whole hours', () => {
    expect(noticeText(t, 60)).toBe('1 hora');
    expect(noticeText(t, 90)).toBe('90 minutos');
  });

  it('falls back when the code has no copy', () => {
    const fallback = 'rewards:errors.generic';

    expect(rewardErrorText(i18n, { body: { error_code: 'REWARDS_COST_CHANGED' } }, fallback)).toMatch(
      /costo en puntos/,
    );
    expect(rewardErrorText(i18n, { body: { error_code: 'NOPE' } }, fallback)).toMatch(/No pudimos hacer el canje/);
    expect(rewardErrorText(i18n, null, fallback)).toMatch(/No pudimos hacer el canje/);
  });
});
