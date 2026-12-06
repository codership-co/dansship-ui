import { useTranslation } from 'react-i18next';

import { Badge } from '@components/ui';

import type { SignupActStatus } from '@core/api';

const ACT_BADGE = { approved: 'outlineActive', in_review: 'outlineWarning', not_approved: 'outlineNeutral' } as const;

/** Status of one act («número»): «En revisión», «Aprobado», «No aprobado». */
export function ActStatusBadge({ status }: { status: SignupActStatus }) {
  const { t } = useTranslation();

  return (
    <Badge variant={ACT_BADGE[status]} size='small'>
      {t(`eventos:participation.actStatus.${status}`)}
    </Badge>
  );
}
