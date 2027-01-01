import { format } from 'date-fns';
import { Button } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useTranslation } from 'react-i18next';
import { LuClipboardList } from 'react-icons/lu';

import { Badge } from '@components/ui';
import { InstructorTeachingEvent } from '@core/api';
import { DEFAULT_ROOM_IMAGE } from '@core/constants';
import { formatTimeDifference, sizedImage } from '@helpers';

interface InstructorEventCardProps {
  event: InstructorTeachingEvent;
  highlighted?: boolean;
  onClick: () => void;
}

export function InstructorEventCard({ event, highlighted = false, onClick }: InstructorEventCardProps) {
  const { t } = useTranslation();
  const cancelled = Boolean(event.is_cancelled);
  const isFull = event.registered_count >= event.capacity;

  return (
    <section
      role={cancelled ? undefined : 'button'}
      tabIndex={cancelled ? undefined : 0}
      onClick={cancelled ? undefined : onClick}
      onKeyDown={event => {
        if (cancelled) return;

        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick();
        }
      }}
      className={cn(
        'relative select-none rounded-2xl gap-3 px-4 py-4 pt-20 xs:pt-30 sm:pt-40 transition-all',
        cancelled
          ? 'opacity-70 grayscale'
          : 'cursor-pointer hover:scale-102 hover:shadow-[0_40px_30px_-30px_#00000055]',
        'group relative grid content-end',
        highlighted && 'ring-2 ring-primary/40',
      )}
    >
      <section
        className='absolute -z-10 top-0 left-0 size-full rounded-2xl'
        style={{
          background: `url('${sizedImage(event.room?.image_url, event.room?.image_sizes, 'medium') || DEFAULT_ROOM_IMAGE}') center center / cover`,
        }}
      />

      <Badge variant='default' size='regular' className='absolute top-0 left-0 m-4 px-4 py-1'>
        {event.type_label ?? t('eventos:types.taller')}
      </Badge>

      {cancelled ? (
        <Badge variant='destructive' className='absolute top-0 right-0 m-4 px-4 py-1'>
          {t('eventos:lifecycle.phase.cancelled')}
        </Badge>
      ) : (
        <p
          className={cn(
            'absolute block font-bold top-0 right-0 m-4 py-1 px-4 bg-accent-200 text-primary rounded-2xl',
            isFull && 'bg-gray-100 text-gray-400',
          )}
        >
          {isFull ? t('bookings:spotsFull') : `${event.registered_count} / ${event.capacity}`}
        </p>
      )}

      <section className='bg-white/50 backdrop-blur-md py-4 px-8 grid gap-4 rounded-xl'>
        <h3 className='text-primary text-center sm:text-left m-0'>{event.name}</h3>
        <section className='grid grid-cols-2 sm:grid-cols-3 gap-8 items-center'>
          <section className='text-center'>
            <h4 className='m-0'>{format(new Date(event.starts_at), 'H:mm a')}</h4>
            <label>{t('bookings:startTime')}</label>
          </section>
          <section className='text-center'>
            <h4 className='m-0'>{formatTimeDifference(event.ends_at, event.starts_at)}</h4>
            <label>{t('bookings:duration')}</label>
          </section>
          <section className='text-center col-span-2 sm:col-span-1'>
            <h4 className='m-0'>{event.room?.name || event.room?.external_location || t('bookings:roomTBA')}</h4>
            <label>{t('bookings:room')}</label>
          </section>
        </section>
        {event.sessions?.length ? (
          <ul className='grid gap-1 text-sm'>
            {event.sessions.map(session => (
              <li key={session.id}>
                {format(new Date(session.starts_at), 'EEE d MMM H:mm')}
                {session.label ? ` · ${session.label}` : ''}
                {session.room_name || session.external_location
                  ? ` · ${session.room_name || session.external_location}`
                  : ''}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {cancelled ? null : (
        <Button
          type='button'
          color='primary'
          variant='solid'
          className='absolute top-full right-8 -translate-y-1/2'
          tabIndex={-1}
        >
          <LuClipboardList className='size-4' />
          {t('instructor:home.viewRoster')}
        </Button>
      )}
    </section>
  );
}
