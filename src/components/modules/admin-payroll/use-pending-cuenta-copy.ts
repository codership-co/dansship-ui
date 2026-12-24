import { useTranslation } from 'react-i18next';

import { buildRegisteredPhoneWhatsAppLink, documentCut } from '@helpers';

import type { PendingCuenta } from '@core/api';

/** Spanish copy of a pending cuenta: why it is pending, and what to write to the person. */
export function usePendingCuentaCopy() {
  const { t } = useTranslation();

  const missing = (item: PendingCuenta) =>
    item.missing_requirements
      .map(code => t(`profile:paymentDocuments.missing.${code}`, { defaultValue: code }))
      .join(', ');

  const reasonKey = (item: PendingCuenta) =>
    item.reason === 'waiting_previous_cut' ? `waiting.${item.waiting_for}` : item.reason;

  const detail = (item: PendingCuenta) =>
    t(`admin:payroll.pending.details.${reasonKey(item)}`, {
      missing: missing(item),
      cut: item.waiting_cut,
    });

  const message = (item: PendingCuenta) => {
    const cut = documentCut(item);
    const cuenta = t(`admin:payroll.pending.message.${cut ? 'cut' : 'month'}`, {
      ...cut,
      month: t(`profile:paymentDocuments.months.${item.period_month}`).toLowerCase(),
      year: item.period_year,
    });

    return t(`admin:payroll.pending.message.${reasonKey(item)}`, {
      name: item.full_name.trim().split(/\s+/)[0],
      cuenta,
      missing: missing(item),
      cut: item.waiting_cut,
    });
  };

  /** Null without a registered phone. A deactivated user can't do what the message asks, so the chat opens empty. */
  const whatsAppLink = (item: PendingCuenta) =>
    buildRegisteredPhoneWhatsAppLink(
      item.phone_country_code,
      item.phone_number,
      item.user_is_active ? message(item) : undefined,
    );

  return { detail, whatsAppLink };
}
