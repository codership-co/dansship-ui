import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { LuImage } from 'react-icons/lu';

import { cheapestPrice, type RentableSpace } from './rentable-space';

import { formatPrice, sizedImage } from '@helpers';

import type { RentalSpaceRoom, RentalSpaces as RentalSpacesResponse } from '@core/api';

interface RentalSpacesProps {
  spaces: RentalSpacesResponse;
  onRent: (space: RentableSpace) => void;
}

const TAG = 'rounded-full bg-muted px-2.5 py-1 text-xs font-medium';

function RoomCard({
  room,
  spaces,
  onRent,
}: {
  room: RentalSpaceRoom;
  spaces: RentalSpacesResponse;
  onRent: () => void;
}) {
  const { t } = useTranslation();
  const price = cheapestPrice(room);

  return (
    <article className='flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-white'>
      {room.image_url ? (
        <img
          src={sizedImage(room.image_url, room.image_sizes, 'medium')}
          alt={t('studioRental:browse.photoAlt', { name: room.name })}
          className='aspect-video w-full object-cover'
        />
      ) : (
        <div className='grid aspect-video place-content-center bg-primary-50 text-primary'>
          <LuImage className='size-8' aria-hidden />
        </div>
      )}
      <div className='flex flex-1 flex-col gap-3 p-5'>
        <div>
          <h3 className='m-0 font-main text-lg font-semibold'>{room.name}</h3>
          <p className='m-0 text-sm text-muted-foreground'>{t('studioRental:browse.upTo', { count: room.capacity })}</p>
        </div>
        {room.description ? <p className='m-0 text-sm'>{room.description}</p> : null}
        {room.items.length > 0 ? (
          <div className='flex flex-wrap gap-1.5'>
            {room.price ? <span className={TAG}>{t('studioRental:browse.wholeRoom')}</span> : null}
            {room.items.map(item => (
              <span key={item.resource_type} className={TAG}>
                {t(`studioRental:resourceTypes.${item.resource_type}`)}
              </span>
            ))}
          </div>
        ) : null}
        {price ? (
          <p className='m-0 mt-auto text-sm'>
            {room.items.length > 0 ? `${t('studioRental:browse.from')} ` : null}
            <strong className='font-title text-xl text-primary'>{formatPrice(Number(price.price), 'COP')}</strong>{' '}
            {t('studioRental:browse.per', { hours: spaces.rate_hours })}
            <span className='block text-muted-foreground'>
              {t('studioRental:browse.bulk', {
                price: formatPrice(Number(price.bulk_price), 'COP'),
                count: spaces.bulk_min_dates,
              })}
            </span>
          </p>
        ) : null}
        <Button
          type='button'
          color='primary'
          variant='solid'
          fullWidth
          className='min-h-11'
          aria-label={t('studioRental:browse.rentNamed', { name: room.name })}
          onClick={onRent}
        >
          {t('studioRental:browse.rent')}
        </Button>
      </div>
    </article>
  );
}

/** The rooms for rent and, apart, the floors or the whole academy. */
export function RentalSpaces({ spaces, onRent }: RentalSpacesProps) {
  const { t } = useTranslation();

  return (
    <div className='grid gap-8'>
      {spaces.rooms.length > 0 ? (
        <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
          {spaces.rooms.map(room => (
            <RoomCard key={room.id} room={room} spaces={spaces} onRent={() => onRent({ kind: 'room', room })} />
          ))}
        </div>
      ) : null}

      {spaces.space_groups.length > 0 ? (
        <section className='grid gap-3'>
          <div>
            <h3 className='m-0 font-main text-lg font-semibold'>{t('studioRental:browse.groupsTitle')}</h3>
            <p className='m-0 text-sm text-muted-foreground'>{t('studioRental:browse.groupsSubtitle')}</p>
          </div>
          <ul className='m-0 list-none divide-y divide-border rounded-2xl border border-border bg-white p-0'>
            {spaces.space_groups.map(group => (
              <li key={group.id} className='flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-4'>
                <div className='min-w-0'>
                  <p className='m-0 font-semibold'>{group.name}</p>
                  <p className='m-0 text-sm text-muted-foreground'>
                    {group.description || group.rooms.map(room => room.name).join(' · ')}
                  </p>
                </div>
                <div className='flex flex-wrap items-center gap-x-5 gap-y-3'>
                  <p className='m-0 text-sm'>
                    <strong className='font-title text-lg text-primary'>
                      {formatPrice(Number(group.price.price), 'COP')}
                    </strong>{' '}
                    {t('studioRental:browse.per', { hours: spaces.rate_hours })}
                  </p>
                  <Button
                    type='button'
                    color='primary'
                    variant='outlined'
                    className='min-h-11'
                    aria-label={t('studioRental:browse.rentNamed', { name: group.name })}
                    onClick={() => onRent({ kind: 'group', group })}
                  >
                    {t('studioRental:browse.rent')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
