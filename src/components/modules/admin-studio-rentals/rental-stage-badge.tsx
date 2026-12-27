import { useTranslation } from 'react-i18next';

import { Badge } from '@components/ui';

import type { RentalStage } from '@core/api';

export const RENTAL_STAGES: Array<RentalStage> = [
  'payment_pending',
  'payment_review',
  'balance_pending',
  'balance_overdue',
  'confirmed',
  'cancelled',
];

const STAGE_CLASS: Record<RentalStage, string> = {
  payment_pending: 'bg-warning-100 text-warning-800',
  payment_review: 'bg-info-100 text-info-800',
  balance_pending: 'bg-warning-100 text-warning-800',
  balance_overdue: 'bg-alert-100 text-alert-800',
  confirmed: 'bg-active-100 text-active-800',
  cancelled: 'bg-gray-100 text-foreground',
};

export function RentalStageBadge({ stage }: { stage: RentalStage }) {
  const { t } = useTranslation();

  return <Badge className={STAGE_CLASS[stage]}>{t(`studioRental:admin.stages.${stage}`)}</Badge>;
}
