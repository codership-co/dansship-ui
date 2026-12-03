import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { EventCancelDialog } from './event-cancel-dialog';

import { useOrPermissions } from '@contexts';
import { type EventAdmin } from '@core/api';
import { PERMISSION } from '@core/permissions';

interface EventCancelButtonProps {
  event: EventAdmin;
  onCancelled: (event: EventAdmin) => void;
}

/** "Cancelar evento", for whoever may cancel. Nothing once it is cancelled. */
export function EventCancelButton({ event, onCancelled }: EventCancelButtonProps) {
  const { t } = useTranslation();
  const canCancel = useOrPermissions([PERMISSION.EVENT_CANCEL]);
  const [open, setOpen] = useState(false);

  if (!canCancel || event.phase === 'cancelled') return null;

  return (
    <>
      <Button type='button' variant='outlined' color='alert' onClick={() => setOpen(true)}>
        {t('eventos:lifecycle.cancel.button')}
      </Button>
      {open ? (
        <EventCancelDialog
          event={event}
          onClose={() => setOpen(false)}
          onCancelled={cancelled => {
            setOpen(false);
            onCancelled(cancelled);
          }}
        />
      ) : null}
    </>
  );
}
