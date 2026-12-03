import type { ReactNode } from 'react';

import { useTranslation } from 'react-i18next';

import { EventNote } from '@components/modules/eventos';
import { toNumber, type EventAdmin } from '@core/api';
import { formatPrice } from '@helpers';

/** What the admin must know about the event's phase: cannot go back to draft, already happened, or cancelled. */
export function EventLifecycleNote({ event }: { event: EventAdmin }) {
  const { t } = useTranslation();

  if (event.phase === 'finished') {
    return <EventNote>{t('eventos:lifecycle.finishedNote')}</EventNote>;
  }

  if (event.phase === 'published' && event.can_unpublish === false) {
    return <EventNote>{t('eventos:lifecycle.unpublishLocked')}</EventNote>;
  }

  if (event.phase !== 'cancelled' || !event.cancellation) return null;

  const { cancelled_by_name: name, cause, reason } = event.cancellation;
  const paid = toNumber(event.cancellation.paid_total);
  const amount = formatPrice(paid, 'COP');
  let money: ReactNode = null;

  if (paid === 0) {
    money = t('eventos:lifecycle.cancelled.nothingDue');
  } else if (cause === 'customer') {
    money = t(
      toNumber(event.cancellation.unpaid_balance) > 0
        ? 'eventos:lifecycle.cancelled.depositNotReturned'
        : 'eventos:lifecycle.cancelled.notReturned',
      { amount },
    );
  }

  return (
    <EventNote tone='warning'>
      <b className='font-semibold'>{t('eventos:lifecycle.cancelled.title')}</b>
      {name ? ` ${t('eventos:lifecycle.cancelled.by', { name })}` : '.'}
      {paid > 0 ? ` ${t(`eventos:lifecycle.cancelled.cause.${cause}`)}` : ''}
      <br />
      {t('eventos:lifecycle.cancelled.reason', { reason })}
      {money ? (
        <>
          <br />
          {money}
        </>
      ) : null}
    </EventNote>
  );
}
