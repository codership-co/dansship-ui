import { formatCalendarDay, toColombiaDateKey } from '@helpers';

import type {
  ChallengeGoalType,
  DANSSHIP_ERROR_CODE,
  MedalLevel,
  NewRewardMedal,
  RewardMedal,
  RewardMovement,
  RewardRedemption,
} from '@core/api';
import type { i18n as I18n, TFunction } from 'i18next';

/** Copy of an API error, or `fallback` when its code has none. */
export function rewardErrorText(
  i18n: I18n,
  error: { body?: { error_code?: DANSSHIP_ERROR_CODE | string } } | null | undefined,
  fallback: string,
): string {
  const key = `errors:codes.${error?.body?.error_code}`;

  return i18n.t(i18n.exists(key) ? key : fallback);
}

/** An API calendar day («2028-03-31») as «31 de marzo de 2028». */
export const longDay = (day: string): string => formatCalendarDay(day, 'es');

/** «31 de marzo», for texts that already say the year. */
export const dayAndMonth = (day: string): string => longDay(day).replace(/ de \d{4}$/, '');

/** «marzo de 2027». */
export const monthAndYear = (day: string): string => longDay(day).replace(/^\d+ de /, '');

/** «1 al 30 de junio», or «28 de mayo al 10 de junio». */
export function dayRange(from: string, to: string): string {
  if (from === to) return dayAndMonth(from);

  const start = from.slice(0, 7) === to.slice(0, 7) ? String(Number(from.slice(8))) : dayAndMonth(from);

  return `${start} al ${dayAndMonth(to)}`;
}

/** Texts of a challenge: its goal, or how far the person is. */
export const challengeText = (
  t: TFunction,
  prefix: 'rewards:challenge.goal' | 'rewards:challenge.progress' | 'rewards:admin.challenges.goal',
  challenge: { goal_type: ChallengeGoalType; class_names: Array<string> },
  target: number,
  current = 0,
): string =>
  t(`${prefix}.${challenge.goal_type}`, {
    count: target,
    current,
    classes: challenge.class_names.join(' o '),
  });

/** An instant from the API as its Bogotá day. */
export const instantDay = (value: string): string => longDay(toColombiaDateKey(value));

/** Name of what was redeemed. A class has none: its groups are internal and only the admin knows them. */
export const redeemedItemName = (t: TFunction, kind: string | null, itemName: string | null): string =>
  kind === 'class' ? t('rewards:item.class') : (itemName ?? '');

/** Status of a redemption. `scope` picks the wording for the person or for the admin. */
export function redemptionStatusText(
  t: TFunction,
  { status, status_at }: Pick<RewardRedemption, 'status' | 'status_at'>,
  scope: 'person' | 'admin' = 'person',
): string {
  const prefix = scope === 'admin' ? 'rewards:admin.status' : 'rewards:status';

  if (status === 'used' && !status_at) return t(`${prefix}.usedNoDate`);

  return t(`${prefix}.${status}`, { date: status_at ? instantDay(status_at) : '' });
}

/** Movements that say who did it, when the points of a minor reach the guardian. */
const NAMED_REASONS = new Set<RewardMovement['reason']>([
  'class_attended',
  'class_rated',
  'streak',
  'late_cancel',
  'challenge',
  'first_steps',
  'medal',
]);

/** «Bronce», «Plata» or «Oro». */
export const levelText = (t: TFunction, level: MedalLevel): string => t(`rewards:medals.levels.${level}`);

/** One line of the points history. `scope` picks the wording for the person or for the admin. */
export function movementText(t: TFunction, movement: RewardMovement, scope: 'person' | 'admin' = 'person'): string {
  const prefix = scope === 'admin' ? 'rewards:admin.movementText' : 'rewards:movement';
  const { reason, person_name: name, entry_type: type } = movement;
  const detail =
    reason === 'medal' && movement.medal_level
      ? t('rewards:movement.medalDetail', { name: movement.detail, level: levelText(t, movement.medal_level) })
      : movement.detail;

  if (reason === 'expiry') return t(`${prefix}.expiry`, { year: movement.season_year });

  if (reason === 'redemption') {
    const item = redeemedItemName(t, movement.redemption_kind, detail);

    return type === 'refund' ? t(`${prefix}.refund`, { item }) : item;
  }

  const label = t(`${prefix}.${reason}${name && NAMED_REASONS.has(reason) ? 'For' : ''}`, { detail, name });

  // An adjustment that takes points away is not a correction of another movement.
  return type === 'reversal' && reason !== 'adjustment' ? t(`${prefix}.reversal`, { label }) : label;
}

const monthName = (day: string): string => monthAndYear(day).replace(/ de \d{4}$/, '');

/** «Constancia de junio» or «Constancia 2027» while it can still be won in that month or year. */
export function medalName(t: TFunction, medal: RewardMedal, today = toColombiaDateKey(new Date())): string {
  if (medal.is_awarded) return medal.name;

  if (medal.period === 'month') return t('rewards:medals.inMonth', { name: medal.name, month: monthName(today) });

  return medal.edition ? `${medal.name} ${medal.edition}` : medal.name;
}

/** When it was won or how many times, or how far it is. `isSelf` is false for a guardian looking at a minor. */
export function medalText(t: TFunction, medal: RewardMedal, isSelf: boolean): string {
  const suffix = isSelf ? '' : 'For';
  const { awarded_on: awardedOn, has_podium: hasPodium, level, levels_won: won } = medal;

  if (!awardedOn) {
    const progress = t(`rewards:medals.progress.${medal.metric}`, {
      current: medal.current,
      target: medal.target,
      count: medal.target,
    });

    return hasPodium ? t('rewards:medals.towards', { progress, level: levelText(t, level).toLowerCase() }) : progress;
  }

  if (medal.metric === 'founder_year' || medal.metric === 'team_founder_year') {
    return t(`rewards:medals.founder${suffix}`, { year: awardedOn.slice(0, 4) });
  }

  if (won.some(({ times }) => times > 1)) {
    return hasPodium
      ? won
          .map(({ level: one, times }) => t('rewards:medals.times', { level: levelText(t, one), count: times }))
          .join(' · ')
      : t(`rewards:medals.repeated${suffix}`, { count: won[0].times });
  }

  const text = t(`rewards:medals.awarded${suffix}`, { date: monthAndYear(awardedOn) });

  return hasPodium ? t('rewards:medals.awardedLevel', { level: levelText(t, level), text }) : text;
}

/** «Bronce · Junio de 2027» of a medal just won; empty when neither says anything. */
export function newMedalDetail(t: TFunction, medal: NewRewardMedal): string {
  const { period, awarded_on: day } = medal;
  const month = monthAndYear(day);
  const when =
    period === 'month' ? month.charAt(0).toUpperCase() + month.slice(1) : period === 'year' ? day.slice(0, 4) : '';
  const level = medal.has_podium ? levelText(t, medal.level) : '';

  return level && when ? t('rewards:celebration.detail', { level, when }) : level || when;
}

/** «Con 4 clases más este mes llegas a plata.», or null at the highest level. */
export function nextLevelText(t: TFunction, medal: NewRewardMedal): string | null {
  const { next_level: next, period, metric, person_name: personName } = medal;
  const count = next ? next.target - next.current : 0;

  if (!next || count <= 0) return null;

  const amount = t(`rewards:celebration.amount.${metric}`, { count });

  return t(`rewards:celebration.next${personName ? 'For' : ''}`, {
    amount: period === 'month' || period === 'year' ? t(`rewards:celebration.when.${period}`, { amount }) : amount,
    level: levelText(t, next.level).toLowerCase(),
  });
}

/** Minutes as «1 hora» or «90 minutos». */
export const noticeText = (t: TFunction, minutes: number): string =>
  minutes % 60 === 0
    ? t('rewards:rates.hours', { count: minutes / 60 })
    : t('rewards:rates.minutes', { count: minutes });
