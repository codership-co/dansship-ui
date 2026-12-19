import { useTranslation } from 'react-i18next';

import { bogotaMomentLabel } from './class-cancellation';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { classLevelLabelKey } from '@helpers';

import type { ClassSeatAlertWaiting } from '@core/api';

/** «Esperan cupo»: who asked to be told when a seat opens (ADR-077). Renders nothing when there is nobody. */
export function ClassWaitingForSeatSection({ waiting }: { waiting?: Array<ClassSeatAlertWaiting> }) {
  const { t } = useTranslation();

  if (!waiting?.length) {
    return null;
  }

  const title = t('admin:roster.waitingForSeat.title', { count: waiting.length });

  return (
    <section className='grid grid-cols-1 gap-3 border-t border-border pt-6' aria-label={title}>
      <div className='grid gap-1'>
        <h5 className='text-sm font-semibold'>{title}</h5>
        <p className='m-0 text-sm text-muted-foreground'>
          {t('admin:roster.waitingForSeat.note', { count: waiting.length })}
        </p>
      </div>
      <div className='rounded-md border bg-white/50'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('admin:roster.studentName')}</TableHead>
              <TableHead>{t('common:email')}</TableHead>
              <TableHead>{t('common:level')}</TableHead>
              <TableHead>{t('admin:roster.waitingForSeat.activeSince')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {waiting.map(person => (
              <TableRow key={person.user_id}>
                <TableCell>{person.full_name || '-'}</TableCell>
                <TableCell>
                  {person.email || '-'}
                  {person.guardian_name ? (
                    <span className='block text-xs text-muted-foreground'>
                      {t('admin:roster.waitingForSeat.guardian', { name: person.guardian_name })}
                    </span>
                  ) : null}
                </TableCell>
                <TableCell>{t(classLevelLabelKey(person.class_level) ?? 'admin:roster.noLevel')}</TableCell>
                <TableCell>{bogotaMomentLabel(person.activated_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
