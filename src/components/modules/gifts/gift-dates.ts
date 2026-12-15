import { formatCalendarDay } from '@helpers';

/** «7:00 a. m.» for the configured Bogotá send hour. */
export function formatSendHour(hour: number, lang = 'es'): string {
  return new Intl.DateTimeFormat(lang === 'es' ? 'es-CO' : 'en-US', { hour: 'numeric', minute: '2-digit' }).format(
    new Date(2000, 0, 1, hour),
  );
}

/** «24 de diciembre de 2026, 7:00 a. m.» */
export function formatSendMoment(day: string, hour: number, lang = 'es'): string {
  return `${formatCalendarDay(day, lang)}, ${formatSendHour(hour, lang)}`;
}

export type GiftSendState = 'sent' | 'cancelled' | 'scheduled' | 'onApproval' | 'soon';

interface GiftSendFacts {
  status: string;
  email_sent: boolean;
  scheduled_send_date: string | null;
}

/**
 * Where the gift email stands (ADR-074), the one rule every screen shows:
 * - `sent`: it went out;
 * - `cancelled`: the gift was claimed (QR) or ended before it went out;
 * - `scheduled`: it goes out on its chosen day (today included, before the hour);
 * - `onApproval`: it goes out when the payment is approved;
 * - `soon`: paid and due; the hourly job sends it.
 */
export function giftSendState(gift: GiftSendFacts, today: string): GiftSendState {
  if (gift.email_sent) return 'sent';

  if (gift.status !== 'pending_payment' && gift.status !== 'pending_claim') return 'cancelled';

  if (gift.scheduled_send_date && gift.scheduled_send_date >= today) return 'scheduled';

  return gift.status === 'pending_payment' ? 'onApproval' : 'soon';
}
