import { formatCalendarDay, toColombiaDateKey } from '@helpers';

import type { DANSSHIP_ERROR_CODE, RewardMedal, RewardMovement, RewardRedemption } from '@core/api';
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

/** An instant from the API as its Bogotá day. */
export const instantDay = (value: string): string => longDay(toColombiaDateKey(value));

/** Name of what was redeemed: the product, or «Clase de baile o aéreos». */
export function redeemedItemName(t: TFunction, kind: string | null, itemName: string | null): string {
  if (kind !== 'class') return itemName ?? '';

  return t('rewards:item.class', { groups: groupList((itemName ?? '').split(', ')) });
}

/** Class groups inside a sentence: «baile o aéreos». */
export const groupList = (names: Array<string>): string =>
  new Intl.ListFormat('es', { type: 'disjunction' }).format(names.map(name => name.toLowerCase()));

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

/** One line of the points history. */
export function movementText(t: TFunction, movement: RewardMovement): string {
  const { reason, detail, person_name: name, entry_type: type } = movement;

  if (reason === 'expiry') return t('rewards:movement.expiry', { year: movement.season_year });

  if (reason === 'redemption') {
    const item = redeemedItemName(t, movement.redemption_kind, detail);

    return type === 'refund' ? t('rewards:movement.refund', { item }) : item;
  }

  const hasNamedText = reason === 'class_attended' || reason === 'streak' || reason === 'late_cancel';
  const label = t(`rewards:movement.${reason}${name && hasNamedText ? 'For' : ''}`, { detail, name });

  return type === 'reversal' ? t('rewards:movement.reversal', { label }) : label;
}

export const medalName = (medal: RewardMedal): string =>
  medal.edition ? `${medal.name} ${medal.edition}` : medal.name;

/** When it was reached, or how far it is. `isSelf` is false for a guardian looking at a minor. */
export function medalText(t: TFunction, medal: RewardMedal, isSelf: boolean): string {
  const suffix = isSelf ? '' : 'For';

  if (!medal.awarded_on) {
    return t(`rewards:medals.progress.${medal.metric}`, { current: medal.current, target: medal.target });
  }

  if (medal.metric === 'founder_year' || medal.metric === 'team_founder_year') {
    return t(`rewards:medals.founder${suffix}`, { year: medal.awarded_on.slice(0, 4) });
  }

  return t(`rewards:medals.awarded${suffix}`, { date: monthAndYear(medal.awarded_on) });
}

/** Minutes as «1 hora» or «90 minutos». */
export const noticeText = (t: TFunction, minutes: number): string =>
  minutes % 60 === 0
    ? t('rewards:rates.hours', { count: minutes / 60 })
    : t('rewards:rates.minutes', { count: minutes });
