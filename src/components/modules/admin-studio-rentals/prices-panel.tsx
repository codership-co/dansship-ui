import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { PersonTerms } from './person-terms';
import { RateDialog, type RateTarget } from './rate-dialog';
import { groupLack, type RentalLack, roomLack } from './rental-readiness';
import { RentalRules } from './rental-rules';
import { CELL_LABEL, TABLE_BOX, TABLE_CELL, TABLE_HEAD, TABLE_HEAD_CELL, TABLE_ROW } from './responsive-table';
import { SpaceGroupDialog } from './space-group-dialog';
import { useRentalSetup } from './use-rental-setup';

import { SpinnerLoader } from '@components/loaders';
import { Badge } from '@components/ui';
import {
  DansshipAPI,
  type RentalCatalogGroup,
  type RentalCatalogRoom,
  type RentalRate,
  type RoomResourceType,
} from '@core/api';
import { cn, formatPrice } from '@helpers';
import { usePromise } from '@hooks';

const RESOURCE_TYPES: Array<RoomResourceType> = ['pole', 'lyra', 'aerial_fabric', 'pendular_pole'];
const PRICE_KEYS = ['general_price', 'general_bulk_price', 'community_price', 'community_bulk_price'] as const;

interface PriceRow {
  key: string;
  label: string;
  detail: string;
  rate: RentalRate | null;
  target: RateTarget;
}

/** «Precios y reglas»: the prices of each space, the rules and the terms of a person. */
export function PricesPanel() {
  const { t } = useTranslation();
  const { setup, hasError, reload } = useRentalSetup();
  const { response: taxTypes } = usePromise(() => DansshipAPI.billingAdmin.getTaxTypes());
  const { response: settings, reFetch: reloadSettings } = usePromise(() => DansshipAPI.studioRentalAdmin.getSettings());
  const [target, setTarget] = useState<RateTarget | null>(null);
  const [group, setGroup] = useState<RentalCatalogGroup | 'new' | null>(null);

  if (hasError || settings?.ok === false) {
    return <p className='m-0 py-8 text-center text-sm'>{t('studioRental:admin.loadError')}</p>;
  }

  if (!setup || !settings?.data) {
    return (
      <div className='flex justify-center py-8'>
        <SpinnerLoader />
      </div>
    );
  }

  const { catalog, blocks } = setup;
  const rates = [
    ...catalog.rooms.flatMap(room => [room.rate, ...room.items.map(item => item.rate)]),
    ...catalog.space_groups.map(item => item.rate),
  ];
  const defaultTax = rates.find(rate => rate !== null)?.tax_type_id ?? '';

  const roomRows = (room: RentalCatalogRoom): Array<PriceRow> => {
    const wholeRoom = t('studioRental:browse.wholeRoom');

    return [
      {
        key: 'room',
        label: wholeRoom,
        detail: '',
        rate: room.rate,
        target: { title: `${room.name} · ${wholeRoom}`, room_id: room.id, rate: room.rate },
      },
      ...room.items.map(item => {
        const label = t(`studioRental:resourceTypes.${item.resource_type}`);

        return {
          key: item.resource_type,
          label,
          detail: t('studioRental:admin.prices.units', { count: item.quantity }),
          rate: item.rate,
          target: {
            title: `${room.name} · ${label}`,
            room_id: room.id,
            resource_type: item.resource_type,
            quantity: item.quantity,
            rate: item.rate,
          },
        };
      }),
    ];
  };

  const groupRow = (item: RentalCatalogGroup): PriceRow => ({
    key: item.id,
    label: t('studioRental:admin.prices.wholeSpace'),
    detail: item.rooms.map(room => room.name).join(', '),
    rate: item.rate,
    target: { title: item.name, space_group_id: item.id, rate: item.rate },
  });

  const freeTypes = (room: RentalCatalogRoom) =>
    RESOURCE_TYPES.filter(type => !room.items.some(item => item.resource_type === type));

  const saved = (message: string) => {
    toast.success(t(`studioRental:admin.toast.${message}`));
    setTarget(null);
    setGroup(null);
    void reload();
  };

  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-8'>
      <p className='m-0 text-sm text-muted-foreground'>
        {t('studioRental:admin.prices.hint', { hours: catalog.rate_hours, count: settings.data.bulk_min_dates })}
      </p>
      {catalog.rooms.map(room => (
        <PriceSection
          key={room.id}
          name={room.name}
          lack={roomLack(room, blocks)}
          rows={roomRows(room)}
          onEdit={setTarget}
          action={
            freeTypes(room).length > 0
              ? {
                  label: t('studioRental:admin.prices.addItem'),
                  onClick: () =>
                    setTarget({
                      title: `${room.name} · ${t('studioRental:admin.prices.addItem')}`,
                      room_id: room.id,
                      rate: null,
                      newTypes: freeTypes(room),
                    }),
                }
              : null
          }
        />
      ))}
      <section className='grid grid-cols-[minmax(0,1fr)] gap-6'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div>
            <h3 className='m-0 font-main text-lg font-semibold'>{t('studioRental:admin.groups.title')}</h3>
            <p className='m-0 text-sm text-muted-foreground'>{t('studioRental:admin.groups.hint')}</p>
          </div>
          <Button
            type='button'
            color='primary'
            variant='outlined'
            size='small'
            className='min-h-11'
            onClick={() => setGroup('new')}
          >
            {t('studioRental:admin.groups.add')}
          </Button>
        </div>
        {catalog.space_groups.map(item => (
          <PriceSection
            key={item.id}
            name={item.name}
            lack={groupLack(item, blocks)}
            rows={[groupRow(item)]}
            onEdit={setTarget}
            action={{ label: t('studioRental:admin.groups.edit'), onClick: () => setGroup(item) }}
          />
        ))}
      </section>
      <RentalRules settings={settings.data} onSaved={() => void reloadSettings()} />
      <PersonTerms />
      {target ? (
        <RateDialog
          target={target}
          rateHours={catalog.rate_hours}
          taxTypes={taxTypes?.data ?? []}
          defaultTax={defaultTax}
          onClose={() => setTarget(null)}
          onSaved={() => saved('priceSaved')}
        />
      ) : null}
      {group ? (
        <SpaceGroupDialog
          group={group === 'new' ? null : group}
          rooms={catalog.rooms}
          onClose={() => setGroup(null)}
          onSaved={() => saved('groupSaved')}
        />
      ) : null}
    </div>
  );
}

interface PriceSectionProps {
  name: string;
  lack: RentalLack | null;
  rows: Array<PriceRow>;
  action: { label: string; onClick: () => void } | null;
  onEdit: (target: RateTarget) => void;
}

function PriceSection({ name, lack, rows, action, onEdit }: PriceSectionProps) {
  const { t } = useTranslation();

  return (
    <section className='grid grid-cols-[minmax(0,1fr)] gap-3'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
          <h3 className='m-0 font-main text-lg font-semibold'>{name}</h3>
          <Badge className={lack ? 'bg-warning-100 text-warning-800' : 'bg-active-100 text-active-800'}>
            {t(`studioRental:admin.lack.${lack ?? 'none'}`)}
          </Badge>
        </div>
        {action ? (
          <Button
            type='button'
            color='primary'
            variant='outlined'
            size='small'
            className='min-h-11'
            onClick={action.onClick}
          >
            {action.label}
          </Button>
        ) : null}
      </div>
      <div className={TABLE_BOX}>
        <table className='block w-full border-collapse text-sm md:table md:table-fixed'>
          <thead className={TABLE_HEAD}>
            <tr>
              <th className={cn(TABLE_HEAD_CELL, 'w-[30%]')}>{t('studioRental:admin.prices.columns.space')}</th>
              {PRICE_KEYS.map(key => (
                <th key={key} className={cn(TABLE_HEAD_CELL, 'whitespace-normal')}>
                  {t(`studioRental:admin.prices.${key}`)}
                </th>
              ))}
              <th className={cn(TABLE_HEAD_CELL, 'w-24')}>
                <span className='sr-only'>{t('studioRental:admin.rentals.columns.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody className='block md:table-row-group'>
            {rows.map(row => (
              <tr key={row.key} className={TABLE_ROW}>
                <td className={TABLE_CELL}>
                  <strong className='font-semibold'>{row.label}</strong>
                  {row.rate && !row.rate.is_active ? ` · ${t('studioRental:admin.off')}` : null}
                  {row.detail ? <span className='block text-muted-foreground'>{row.detail}</span> : null}
                </td>
                {PRICE_KEYS.map((key, index) => (
                  <td key={key} className={cn(TABLE_CELL, !row.rate && index > 0 && 'max-md:hidden')}>
                    {row.rate ? (
                      <>
                        <span className={CELL_LABEL}>{t(`studioRental:admin.prices.${key}`)}: </span>
                        {formatPrice(Number(row.rate[key]), 'COP')}
                      </>
                    ) : index === 0 ? (
                      t('studioRental:admin.prices.none')
                    ) : null}
                  </td>
                ))}
                <td className={cn(TABLE_CELL, 'md:text-right')}>
                  <Button
                    type='button'
                    color='primary'
                    variant='text'
                    size='small'
                    className='min-h-11 max-md:px-0'
                    aria-label={t('studioRental:admin.editNamed', { name: row.target.title })}
                    onClick={() => onEdit(row.target)}
                  >
                    {t('studioRental:admin.editAction')}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
