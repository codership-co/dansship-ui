import { useTranslation } from 'react-i18next';

import { Badge } from '@components/ui';

import type { ExpenseState } from '@core/api';

const VARIANTS = {
  owed: 'secondary',
  overdue: 'destructive',
  to_reimburse: 'secondary',
  paid: 'default',
  voided: 'destructive',
} as const;

export function ExpenseStateBadge({ state }: { state: ExpenseState }) {
  const { t } = useTranslation();

  return <Badge variant={VARIANTS[state]}>{t(`payments:admin.expenses.state.${state}`)}</Badge>;
}
