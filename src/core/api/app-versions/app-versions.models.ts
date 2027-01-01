export type AppPlatform = 'ios' | 'android';

export type AppVersionStatus = 'ok' | 'update_soon' | 'update_required';

export interface AppVersionUse {
  version: string;
  /** People whose last use, within the active window, was with this version. */
  people: number;
  status: AppVersionStatus;
}

/** Which installed versions of the mobile app still work (ADR-097). */
export interface AppVersionPolicy {
  store_url: string | null;
  /** Older versions are blocked. */
  minimum_version: string | null;
  /** Older versions see a notice and are blocked after `deadline`. */
  next_minimum_version: string | null;
  /** Last Bogotá day (YYYY-MM-DD) on which they work. */
  deadline: string | null;
  updated_at: string | null;
  updated_by_name: string | null;
  active_window_days: number;
  /** Newest first. */
  versions: Array<AppVersionUse>;
}

export interface AppUpdateRequestPayload {
  /** Oldest version people must have. */
  version: string;
  /** Null blocks the older versions now. */
  deadline: string | null;
  /** The admin checked that the version can be downloaded. */
  available_in_store: true;
}
