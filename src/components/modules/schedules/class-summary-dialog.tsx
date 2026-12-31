import { format } from 'date-fns';
import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';

import { describeGridEvent, type GridEvent, type RoomNames } from './schedule-layout';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@components/ui';
import { useDateLocale } from '@hooks';

interface ClassSummaryDialogProps {
  /** The dialog is open while there is one. */
  event: GridEvent | null;
  onClose: () => void;
  roomNames?: RoomNames;
  hideDates?: boolean;
  onViewRoster?: () => void;
  onEdit?: () => void;
  /** The class can only be looked at or cancelled. */
  isEditLocked?: boolean;
  onAddAtTime?: () => void;
}

/** What a class of the phone calendar offers; on a computer the same actions are buttons on the class. */
export function ClassSummaryDialog({
  event,
  onClose,
  roomNames,
  hideDates = false,
  onViewRoster,
  onEdit,
  isEditLocked = false,
  onAddAtTime,
}: ClassSummaryDialogProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();

  if (!event) {
    return null;
  }

  const details = describeGridEvent(event, t, roomNames);
  const start = new Date(event.start_time);
  const day = format(start, hideDates ? 'EEEE' : 'EEEE d MMM', { locale });

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader className='pr-8 text-left'>
          <DialogTitle>{details.name}</DialogTitle>
          <DialogDescription>
            {day}, {format(start, 'HH:mm')} - {format(new Date(event.end_time), 'HH:mm')}
          </DialogDescription>
        </DialogHeader>
        <div className='grid gap-1 text-sm text-muted-foreground'>
          <p className='m-0'>
            {t('schedules:roomLabel')}
            {details.room}
          </p>
          {details.instructorName ? (
            <p className='m-0'>
              {t('schedules:instructorLabel')}
              {details.instructorName}
            </p>
          ) : null}
          {details.isCancelled ? (
            <p className='m-0 font-semibold text-foreground'>{t('schedules:classCancelledBadge')}</p>
          ) : null}
        </div>
        <div className='grid gap-2 empty:hidden [&_button]:min-h-11 [&_button]:w-full'>
          {onViewRoster ? (
            <Button color='primary' variant='solid' type='button' onClick={onViewRoster}>
              {t('admin:users.details.viewRoster')}
            </Button>
          ) : null}
          {onEdit ? (
            <Button color='primary' variant='outlined' type='button' onClick={onEdit}>
              {t(isEditLocked ? 'schedules:viewClass' : 'schedules:editClassShort')}
            </Button>
          ) : null}
          {onAddAtTime ? (
            <Button color='primary' variant='outlined' type='button' onClick={onAddAtTime}>
              {t('schedules:addAnotherShort')}
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
