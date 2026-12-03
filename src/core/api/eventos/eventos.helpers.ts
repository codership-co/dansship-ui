import type { AdminEventListItem, EventPhase } from './eventos.models';

/** Finished or cancelled: the event is shown without prices nor signups (ADR-070). */
export function isClosedPhase(phase: EventPhase | undefined): phase is 'finished' | 'cancelled' {
  return phase === 'finished' || phase === 'cancelled';
}

/** Only events configured by participant types are duplicated; the list marks them `type: "configured"`. */
export function isDuplicableEvent(item: Pick<AdminEventListItem, 'kind' | 'type'>): boolean {
  return item.kind === 'event' && item.type === 'configured';
}
