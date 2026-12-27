import { useTranslation } from 'react-i18next';

import { QuantityStepper } from './quantity-stepper';
import { firstItem } from './rentable-space';
import { OptionCard } from './wizard-pane';

import { formatPrice } from '@helpers';

import type { RentalItemQuantity, RentalSpaceItem, RentalSpaceRoom } from '@core/api';

interface RentalSpaceStepProps {
  room: RentalSpaceRoom;
  rateHours: number;
  /** Null is the whole room. */
  items: Array<RentalItemQuantity> | null;
  onChange: (items: Array<RentalItemQuantity> | null) => void;
}

/** The whole room, or how many of each type of equipment; never which unit. */
export function RentalSpaceStep({ room, rateHours, items, onChange }: RentalSpaceStepProps) {
  const { t } = useTranslation();
  const cheapest = [...room.items].sort((left, right) => Number(left.price.price) - Number(right.price.price))[0];
  const priceText = (price: string) =>
    t('studioRental:wizard.price', { price: formatPrice(Number(price), 'COP'), hours: rateHours });
  const quantityOf = (item: RentalSpaceItem) =>
    items?.find(({ resource_type }) => resource_type === item.resource_type)?.quantity ?? 0;

  const setQuantity = (item: RentalSpaceItem, quantity: number) =>
    onChange(
      room.items
        .map(({ resource_type }) => ({
          resource_type,
          quantity:
            resource_type === item.resource_type
              ? quantity
              : (items?.find(chosen => chosen.resource_type === resource_type)?.quantity ?? 0),
        }))
        .filter(chosen => chosen.quantity > 0),
    );

  return (
    <>
      <div className='grid gap-2.5'>
        {room.price ? (
          <OptionCard
            label={t('studioRental:browse.wholeRoom')}
            hint={t('studioRental:wizard.space.wholeHint', { count: room.capacity })}
            price={priceText(room.price.price)}
            isSelected={!items}
            onSelect={() => onChange(null)}
          />
        ) : null}
        <OptionCard
          label={t('studioRental:wizard.space.items')}
          hint={t('studioRental:wizard.space.itemsHint')}
          price={t('studioRental:wizard.priceFrom', {
            price: formatPrice(Number(cheapest.price.price), 'COP'),
            hours: rateHours,
          })}
          isSelected={Boolean(items)}
          onSelect={() => {
            if (!items) onChange(firstItem(room));
          }}
        />
      </div>
      {items ? (
        <section className='grid gap-2.5'>
          <h4 className='m-0 font-main text-[15px] font-semibold'>{t('studioRental:wizard.space.itemsTitle')}</h4>
          {room.items.map(item => {
            const name = t(`studioRental:resourceTypes.${item.resource_type}`);
            const quantity = quantityOf(item);

            return (
              <div
                key={item.resource_type}
                className='flex items-center justify-between gap-3.5 rounded-xl border border-border px-4 py-3 text-sm'
              >
                <span>
                  <strong className='block text-[15px]'>{name}</strong>
                  {priceText(item.price.price)}
                </span>
                <QuantityStepper
                  label={t('studioRental:wizard.space.quantity', { name })}
                  lessLabel={t('studioRental:wizard.space.less', { name })}
                  moreLabel={t('studioRental:wizard.space.more', { name })}
                  value={quantity}
                  canLess={quantity > 0}
                  canMore={quantity < item.quantity}
                  onLess={() => setQuantity(item, quantity - 1)}
                  onMore={() => setQuantity(item, quantity + 1)}
                />
              </div>
            );
          })}
        </section>
      ) : null}
    </>
  );
}
