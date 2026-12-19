import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';

interface ClassSeatAlertPanelProps {
  isActive: boolean;
  isFull: boolean;
  /** Set when the seat is for someone in the person's care. */
  attendeeName?: string | null;
  /** Another action of the class, such as «Comprar un plan», is the main one. */
  isSecondary?: boolean;
  isLoading: boolean;
  onActivate: () => void;
  onRemove: () => void;
}

/** «Notificarme» of a full class, or the active alert with its way out (ADR-077). */
export function ClassSeatAlertPanel({
  isActive,
  isFull,
  attendeeName = null,
  isSecondary = false,
  isLoading,
  onActivate,
  onRemove,
}: ClassSeatAlertPanelProps) {
  const { t } = useTranslation();
  const copy = (key: 'help' | 'active' | 'seatOpen') =>
    attendeeName ? t(`bookings:seatAlert.${key}For`, { name: attendeeName }) : t(`bookings:seatAlert.${key}`);

  if (isActive) {
    return (
      <>
        <p className='m-0 rounded border border-primary/20 bg-primary/5 p-3 text-sm text-primary'>
          {copy(isFull ? 'active' : 'seatOpen')}
        </p>
        <Button color='primary' variant='outlined' onClick={onRemove} isLoading={isLoading}>
          {t('bookings:seatAlert.remove')}
        </Button>
      </>
    );
  }

  return (
    <>
      <p className='m-0 text-center text-sm text-muted-foreground'>{copy('help')}</p>
      <Button color='primary' variant={isSecondary ? 'outlined' : 'solid'} onClick={onActivate} isLoading={isLoading}>
        {t('bookings:seatAlert.notify')}
      </Button>
    </>
  );
}
