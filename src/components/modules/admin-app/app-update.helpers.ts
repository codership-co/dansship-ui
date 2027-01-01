import { parseISO } from 'date-fns';

import type { AppVersionPolicy, AppVersionUse } from '@core/api';

/** «viernes, 8 de enero». */
export const weekdayAndDay = (day: string): string =>
  new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }).format(parseISO(day));

/** Versions that can be asked for: newer than the current minimum, and with an older one left behind. */
export const requestableVersions = ({ versions, minimum_version }: AppVersionPolicy): Array<AppVersionUse> =>
  versions.slice(0, -1).filter(item => item.status !== 'update_required' && item.version !== minimum_version);

/** People still allowed in whose version is older than `version`. */
export function peopleBelow({ versions }: AppVersionPolicy, version: string): number {
  const position = versions.findIndex(item => item.version === version);

  return versions
    .slice(position + 1)
    .filter(item => item.status !== 'update_required')
    .reduce((total, item) => total + item.people, 0);
}
