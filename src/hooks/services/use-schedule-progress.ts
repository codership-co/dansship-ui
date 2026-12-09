import { useCallback, useEffect, useRef, useState } from 'react';

import { DansshipAPI, type EventSchedule, type ScheduleProgress, type ScheduleProgressAction } from '@core/api';

/** How often an open screen asks where the show is (ADR-064 addendum 2026-12-06: «cada ~10 segundos»). */
export const SCHEDULE_PROGRESS_POLL_MS = 10_000;

interface UseScheduleProgressOptions {
  eventId: string;
  /** The loaded schedule: its `progress` is the starting point and its `updated_at` tells when the order changed. */
  schedule: EventSchedule | null;
  /** The order changed on another screen (a save, a publish): load the schedule again. */
  onOrderChanged: () => void;
}

/**
 * Where the show is along the running order, shared by every admin (ADR-064 addendum 2026-12-06): the «Cronograma»
 * tab and the tablet. Polls while the page is visible; a tap sends the row this screen shows on stage, so a tap that
 * missed another admin's does nothing (the API answers 409 and the progress is refreshed). The rules (what goes on
 * stage, what follows) are the API's.
 */
export const useScheduleProgress = ({ eventId, schedule, onOrderChanged }: UseScheduleProgressOptions) => {
  const [progress, setProgress] = useState<ScheduleProgress | null>(schedule?.progress ?? null);
  const [seen, setSeen] = useState(schedule);
  const [busy, setBusy] = useState(false);
  const updatedAt = useRef(schedule?.updated_at ?? null);
  const orderChanged = useRef(onOrderChanged);
  const onStage = useRef(progress?.on_stage_item_id ?? null);
  // Bumped by every tap or reset: a poll that left before it answers with an older state, so it is dropped.
  const writes = useRef(0);
  const busyRef = useRef(false);

  // A newly loaded schedule brings its progress, adopted in the same render (no frame without a row on stage).
  if (schedule !== seen) {
    setSeen(schedule);

    if (schedule) setProgress(schedule.progress);
  }

  updatedAt.current = schedule?.updated_at ?? null;
  orderChanged.current = onOrderChanged;
  onStage.current = progress?.on_stage_item_id ?? null;

  const refresh = useCallback(async () => {
    const before = writes.current;
    const { ok, data } = await DansshipAPI.participationAdmin.getScheduleProgress(eventId);

    if (!ok || !data || writes.current !== before) return;

    setProgress(data);

    if (data.updated_at !== updatedAt.current) orderChanged.current();
  }, [eventId]);

  const loaded = schedule !== null;

  useEffect(() => {
    if (!loaded) return undefined;

    const poll = () => {
      if (document.visibilityState === 'visible' && !busyRef.current) void refresh();
    };
    const timer = window.setInterval(poll, SCHEDULE_PROGRESS_POLL_MS);

    // Back on screen (the tablet woke up, the tab came back): ask at once instead of waiting for the next poll.
    document.addEventListener('visibilitychange', poll);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [loaded, refresh]);

  const settle = useCallback(
    async (call: Promise<{ ok: boolean; data?: ScheduleProgress | null; error?: unknown }>) => {
      writes.current += 1;
      busyRef.current = true;
      setBusy(true);
      try {
        const { ok, data, error } = await call;

        if (ok && data) {
          setProgress(data);

          return { ok: true as const };
        }

        await refresh();

        return { ok: false as const, error };
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [refresh],
  );

  /** «Siguiente», «Saltar», «Anterior», or `go` with the touched row. */
  const move = useCallback(
    (action: ScheduleProgressAction, itemId?: string) =>
      settle(
        DansshipAPI.participationAdmin.moveScheduleProgress(eventId, {
          action,
          expected_item_id: onStage.current,
          item_id: itemId ?? null,
        }),
      ),
    [eventId, settle],
  );

  /** «Reiniciar» (confirmed by the admin first). */
  const reset = useCallback(
    () => settle(DansshipAPI.participationAdmin.resetScheduleProgress(eventId)),
    [eventId, settle],
  );

  return { progress, busy, move, reset, refresh };
};
