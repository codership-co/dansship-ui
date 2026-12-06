import { useTranslation } from 'react-i18next';

import { Badge } from '@components/ui';
import { type EventPhase } from '@core/api';

const PHASE_VARIANT = {
  draft: 'outline',
  published: 'default',
  finished: 'outlineNeutral',
  cancelled: 'destructive',
} as const;

/** Where the event is in its lifecycle (ADR-070); the API computes the phase. */
export function EventPhaseBadge({ phase, size }: { phase: EventPhase; size?: 'small' | 'regular' }) {
  const { t } = useTranslation();

  return (
    <Badge variant={PHASE_VARIANT[phase]} size={size}>
      {t(`eventos:lifecycle.phase.${phase}`)}
    </Badge>
  );
}
