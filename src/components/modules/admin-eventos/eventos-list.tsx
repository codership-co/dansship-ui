import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { LuCopy, LuEye, LuPencil } from 'react-icons/lu';
import { Link } from 'react-router';

import { useDuplicateEvent } from './use-duplicate-event';

import { EventPhaseBadge } from '@components/modules/eventos';
import { Badge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { isClosedPhase, isDuplicableEvent, type AdminEventListItem } from '@core/api';
import { PageURLS } from '@core/constants';

interface EventosListProps {
  items: Array<AdminEventListItem>;
}

export function EventosList({ items }: EventosListProps) {
  const { t } = useTranslation();
  const { duplicate, duplicatingId } = useDuplicateEvent();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('eventos:admin.columns.name')}</TableHead>
          <TableHead>{t('eventos:admin.columns.date')}</TableHead>
          <TableHead>{t('eventos:admin.columns.status')}</TableHead>
          <TableHead>{t('eventos:admin.columns.enrolled')}</TableHead>
          <TableHead>{t('eventos:admin.columns.actions')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map(item => {
          const closed = isClosedPhase(item.phase);
          const openLabel = t(closed ? 'eventos:lifecycle.view' : 'eventos:lifecycle.edit');
          const duplicateLabel = t('eventos:lifecycle.duplicate');

          return (
            <TableRow key={`${item.kind}-${item.id}`}>
              <TableCell>
                <div className='flex items-center gap-2'>
                  {item.kind === 'combo' ? (
                    <Badge variant='outline'>{t('eventos:admin.comboBadge')}</Badge>
                  ) : item.type_label ? (
                    <Badge variant='outline'>{item.type_label}</Badge>
                  ) : null}
                  <span>{item.name}</span>
                </div>
              </TableCell>
              <TableCell>{item.date_label ?? '—'}</TableCell>
              <TableCell>
                <EventPhaseBadge phase={item.phase} />
              </TableCell>
              <TableCell>
                {item.capacity !== null ? `${item.holding_registrations}/${item.capacity}` : item.holding_registrations}
              </TableCell>
              <TableCell>
                <div className='flex items-center gap-1'>
                  <Link
                    to={
                      item.kind === 'combo'
                        ? PageURLS.admin.eventoComboEdit(item.id)
                        : PageURLS.admin.eventoEdit(item.id)
                    }
                  >
                    <Button
                      type='button'
                      color='primary'
                      variant='outlined'
                      size='small'
                      forIcon
                      aria-label={`${openLabel}: ${item.name}`}
                      title={openLabel}
                    >
                      {closed ? <LuEye aria-hidden /> : <LuPencil aria-hidden />}
                    </Button>
                  </Link>
                  {isDuplicableEvent(item) ? (
                    <Button
                      type='button'
                      color='primary'
                      variant='text'
                      size='small'
                      forIcon
                      disabled={duplicatingId !== null}
                      aria-label={`${duplicateLabel}: ${item.name}`}
                      title={duplicateLabel}
                      onClick={() => void duplicate(item.id)}
                    >
                      <LuCopy aria-hidden />
                    </Button>
                  ) : null}
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
