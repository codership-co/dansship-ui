import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { rentalAdminErrorText } from './rental-admin-errors';
import { Field, MAX_PRICE_DIGITS, OptionSelect, RentalDialog, SwitchRow } from './rental-form';

import { Input } from '@components/ui';
import { DansshipAPI, type RentalRate, type RentalRatePayload, type RoomResourceType, type TaxType } from '@core/api';
import { useCallablePromise } from '@hooks';

const PRICE_KEYS = ['general_price', 'general_bulk_price', 'community_price', 'community_bulk_price'] as const;
const MAX_UNITS = 50;

/** What the price is for. `newTypes` are the equipment types the room can still add. */
export interface RateTarget {
  title: string;
  room_id?: string;
  space_group_id?: string;
  resource_type?: RoomResourceType;
  quantity?: number;
  rate: RentalRate | null;
  newTypes?: Array<RoomResourceType>;
}

interface RateDialogProps {
  target: RateTarget;
  rateHours: number;
  taxTypes: Array<TaxType>;
  /** The tax other prices use. */
  defaultTax: string;
  onClose: () => void;
  onSaved: () => void;
}

const digits = (value: string) => value.replace(/\D/g, '');

/** The four prices of a room, an equipment type or a group of rooms. */
export function RateDialog({ target, rateHours, taxTypes, defaultTax, onClose, onSaved }: RateDialogProps) {
  const { t } = useTranslation();
  const [type, setType] = useState(target.resource_type ?? target.newTypes?.[0]);
  const [quantity, setQuantity] = useState(target.quantity ? String(target.quantity) : '');
  const [prices, setPrices] = useState(() =>
    PRICE_KEYS.map(key => (target.rate ? String(Math.round(Number(target.rate[key]))) : '')),
  );
  const [taxTypeId, setTaxTypeId] = useState(target.rate?.tax_type_id ?? defaultTax);
  const [isActive, setIsActive] = useState(target.rate?.is_active ?? true);
  const [error, setError] = useState<string | null>(null);
  const { call: save, isLoading } = useCallablePromise((payload: RentalRatePayload) =>
    DansshipAPI.studioRentalAdmin.saveRate(payload),
  );

  const problem = () => {
    if (type && !(Number(quantity) >= 1 && Number(quantity) <= MAX_UNITS)) return 'missingQuantity';

    if (prices.some(price => !(Number(price) > 0))) return 'missingPrices';

    return taxTypeId ? null : 'missingTax';
  };

  const submit = async () => {
    const found = problem();

    if (found) {
      setError(t(`studioRental:admin.errors.${found}`, { max: MAX_UNITS }));

      return;
    }

    const [general_price, general_bulk_price, community_price, community_bulk_price] = prices;
    const result = await save({
      ...(target.space_group_id ? { space_group_id: target.space_group_id } : { room_id: target.room_id }),
      ...(type ? { resource_type: type, quantity: Number(quantity) } : {}),
      general_price,
      general_bulk_price,
      community_price,
      community_bulk_price,
      tax_type_id: taxTypeId,
      is_active: isActive,
    });

    if (result.ok) onSaved();
    else setError(rentalAdminErrorText(result.error, t));
  };

  return (
    <RentalDialog
      title={target.title}
      description={t('studioRental:admin.prices.per', { hours: rateHours })}
      error={error}
      isSaving={isLoading}
      onSave={() => void submit()}
      onClose={onClose}
    >
      {target.newTypes ? (
        <Field label={t('studioRental:admin.prices.type')}>
          {id => (
            <OptionSelect
              id={id}
              value={type ?? ''}
              options={(target.newTypes ?? []).map(value => ({
                value,
                label: t(`studioRental:resourceTypes.${value}`),
              }))}
              onChange={value => setType(value as RoomResourceType)}
            />
          )}
        </Field>
      ) : null}
      {type ? (
        <Field label={t('studioRental:admin.prices.quantity')}>
          {id => (
            <Input
              id={id}
              inputMode='numeric'
              value={quantity}
              onChange={event => {
                setQuantity(digits(event.target.value));
                setError(null);
              }}
            />
          )}
        </Field>
      ) : null}
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        {PRICE_KEYS.map((key, index) => (
          <Field key={key} label={t(`studioRental:admin.prices.${key}`)}>
            {id => (
              <Input
                id={id}
                inputMode='numeric'
                maxLength={MAX_PRICE_DIGITS}
                value={prices[index]}
                onChange={event => {
                  const next = digits(event.target.value);

                  setPrices(current => current.map((price, position) => (position === index ? next : price)));
                  setError(null);
                }}
              />
            )}
          </Field>
        ))}
      </div>
      <Field label={t('studioRental:admin.prices.tax')}>
        {id => (
          <OptionSelect
            id={id}
            value={taxTypeId}
            placeholder={t('studioRental:admin.prices.taxPlaceholder')}
            options={taxTypes
              .filter(tax => tax.is_active || tax.id === taxTypeId)
              .map(tax => ({
                value: tax.id,
                label: tax.current_percentage ? `${tax.name} (${Number(tax.current_percentage)} %)` : tax.name,
              }))}
            onChange={value => {
              setTaxTypeId(value);
              setError(null);
            }}
          />
        )}
      </Field>
      <SwitchRow label={t('studioRental:admin.prices.active')} checked={isActive} onChange={setIsActive} />
    </RentalDialog>
  );
}
