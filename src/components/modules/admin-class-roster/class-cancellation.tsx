import { useTranslation } from 'react-i18next';
import { LuTriangleAlert } from 'react-icons/lu';

import { Badge } from '@components/ui';

import type { ClassCancellation, ClassHistoryEntry } from '@core/api';
import type { TFunction } from 'i18next';

/** «5 dic 2026, 8:12 a. m.»: an instant as seen in Bogotá. */
export function bogotaMomentLabel(iso: string): string {
  const parts = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(new Date(iso));
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? '';

  return `${value('day')} ${value('month')} ${value('year')}, ${value('hour')}:${value('minute')} ${value('dayPeriod')}`.replace(
    /\u00a0|\u202f/g,
    ' ',
  );
}

/** «La canceló Andrea Gómez (admin) el 5 dic 2026, 8:12 a. m. Nota: «Quorum».» */
export function cancellationLine(t: TFunction, cancellation: ClassCancellation): string {
  const when = bogotaMomentLabel(cancellation.cancelled_at);
  const by = cancellation.by_system
    ? t('admin:roster.cancelledBySystem', { when })
    : cancellation.cancelled_by_name
      ? t('admin:roster.cancelledByPerson', { name: cancellation.cancelled_by_name, when })
      : t('admin:roster.cancelledByUnknown', { when });

  return cancellation.note ? `${by} ${t('admin:roster.cancelledNote', { note: cancellation.note })}` : by;
}

export function WarningAlert({ title, lines }: { title: string; lines: Array<string> }) {
  return (
    <div
      role='alert'
      className='flex gap-3 rounded-md border border-warning-200 bg-warning-50 px-3 py-3 text-sm text-warning-800'
    >
      <LuTriangleAlert className='mt-0.5 h-5 w-5 shrink-0' aria-hidden />
      <div className='grid gap-1'>
        <p className='font-semibold'>{title}</p>
        {lines.map(line => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  );
}

/** The class is cancelled: who cancelled it, and that registering attendance reactivates it. */
export function CancelledClassWarning({ cancellation }: { cancellation: ClassCancellation }) {
  const { t } = useTranslation();

  return (
    <WarningAlert
      title={t('admin:roster.cancelledTitle')}
      lines={[cancellationLine(t, cancellation), t('admin:roster.cancelledReopens')]}
    />
  );
}

/**
 * An issued cuenta de cobro already covers the class. When the class was cancelled at issue time the cuenta
 * does not include it, so the copy differs. Advisory only: the admin decides whether to void and reissue it.
 */
export function IssuedCuentaWarning({
  excludesClass,
  rosterIsEmpty,
}: {
  excludesClass: boolean;
  rosterIsEmpty: boolean;
}) {
  const { t } = useTranslation();

  if (excludesClass) {
    return (
      <WarningAlert
        title={t('admin:roster.cuentaWarningCancelledTitle')}
        lines={[t('admin:roster.cuentaWarningCancelledBody')]}
      />
    );
  }

  return (
    <WarningAlert
      title={t('admin:roster.cuentaWarningTitle')}
      lines={[rosterIsEmpty ? t('admin:roster.cuentaWarningEmptyRoster') : t('admin:roster.cuentaWarningBody')]}
    />
  );
}

function historyActor(t: TFunction, entry: ClassHistoryEntry): string {
  if (entry.by_system) {
    return t('admin:roster.history.system');
  }

  return entry.actor_name
    ? t('admin:roster.history.person', { name: entry.actor_name })
    : t('admin:roster.history.unknownPerson');
}

function historyDetail(t: TFunction, entry: ClassHistoryEntry): string | null {
  if (entry.kind === 'reactivated') {
    return entry.attendee_name
      ? t('admin:roster.history.reactivatedBy', { name: entry.attendee_name })
      : t('admin:roster.history.reactivatedByUnknown');
  }

  return entry.note ? t('admin:roster.history.note', { note: entry.note }) : null;
}

/** «Historial de la clase»: its cancellations and reactivations. Renders nothing when there are none. */
export function ClassHistorySection({ history }: { history?: Array<ClassHistoryEntry> }) {
  const { t } = useTranslation();

  if (!history?.length) {
    return null;
  }

  return (
    <section className='grid gap-3' aria-label={t('admin:roster.history.title')}>
      <h5 className='text-sm font-semibold'>{t('admin:roster.history.title')}</h5>
      <ul className='m-0 grid list-none gap-2 rounded-xl border border-border p-0'>
        {history.map((entry, index) => {
          const detail = historyDetail(t, entry);

          return (
            <li
              key={`${index}-${entry.kind}-${entry.occurred_at}`}
              className='grid gap-1 border-b border-border px-4 py-3 text-sm last:border-b-0'
            >
              <span className='flex flex-wrap items-center gap-2'>
                <Badge variant={entry.kind === 'cancelled' ? 'outlineWarning' : 'outlineActive'} size='small'>
                  {t(`admin:roster.history.${entry.kind}`)}
                </Badge>
                <span className='font-semibold'>{bogotaMomentLabel(entry.occurred_at)}</span>
                <span className='text-muted-foreground'>· {historyActor(t, entry)}</span>
              </span>
              {detail ? <span className='text-muted-foreground'>{detail}</span> : null}
              {entry.kind === 'cancelled' && entry.credits_withheld ? (
                <span className='text-muted-foreground'>{t('admin:roster.history.creditsWithheld')}</span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
