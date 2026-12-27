import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { rentalAdminErrorText } from './rental-admin-errors';
import { Field, RentalDialog, SwitchRow } from './rental-form';

import { Checkbox, Input, Label } from '@components/ui';
import { DansshipAPI, type RentalCatalogGroup, type SpaceGroupPayload } from '@core/api';
import { useCallablePromise } from '@hooks';

const MIN_ROOMS = 2;

interface SpaceGroupDialogProps {
  group: RentalCatalogGroup | null;
  rooms: Array<{ id: string; name: string }>;
  onClose: () => void;
  onSaved: () => void;
}

/** A floor or the whole academy: which rooms it takes. Its price is edited like any other. */
export function SpaceGroupDialog({ group, rooms, onClose, onSaved }: SpaceGroupDialogProps) {
  const { t } = useTranslation();
  const baseId = useId();
  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [roomIds, setRoomIds] = useState(() => group?.rooms.map(room => room.id) ?? []);
  const [isActive, setIsActive] = useState(group?.is_active ?? true);
  const [error, setError] = useState<string | null>(null);
  const { call: save, isLoading } = useCallablePromise((payload: SpaceGroupPayload) =>
    group
      ? DansshipAPI.studioRentalAdmin.updateSpaceGroup(group.id, payload)
      : DansshipAPI.studioRentalAdmin.createSpaceGroup(payload),
  );
  // A room that was switched off stays in the list while the group has it.
  const options = [...rooms, ...(group?.rooms ?? []).filter(room => !rooms.some(({ id }) => id === room.id))];

  const submit = async () => {
    if (!name.trim() || roomIds.length < MIN_ROOMS) {
      setError(t(`studioRental:admin.errors.${name.trim() ? 'invalidGroup' : 'missingName'}`));

      return;
    }

    const result = await save({
      name: name.trim(),
      description: description.trim() || null,
      room_ids: roomIds,
      is_active: isActive,
    });

    if (result.ok) onSaved();
    else setError(rentalAdminErrorText(result.error, t));
  };

  return (
    <RentalDialog
      title={t(`studioRental:admin.groups.${group ? 'edit' : 'add'}`)}
      description={t('studioRental:admin.groups.hint')}
      error={error}
      isSaving={isLoading}
      onSave={() => void submit()}
      onClose={onClose}
    >
      <Field label={t('studioRental:admin.groups.name')}>
        {id => (
          <Input
            id={id}
            maxLength={100}
            placeholder={t('studioRental:admin.groups.namePlaceholder')}
            value={name}
            onChange={event => {
              setName(event.target.value);
              setError(null);
            }}
          />
        )}
      </Field>
      <Field label={t('studioRental:admin.groups.description')}>
        {id => (
          <Input id={id} maxLength={500} value={description} onChange={event => setDescription(event.target.value)} />
        )}
      </Field>
      <fieldset className='m-0 min-w-0 border-0 p-0'>
        <legend className='mb-1 p-0 text-label font-medium'>{t('studioRental:admin.groups.rooms')}</legend>
        {options.map(room => (
          <div key={room.id} className='flex min-h-11 items-center gap-3'>
            <Checkbox
              id={`${baseId}-${room.id}`}
              checked={roomIds.includes(room.id)}
              onCheckedChange={checked => {
                setRoomIds(current => (checked ? [...current, room.id] : current.filter(id => id !== room.id)));
                setError(null);
              }}
            />
            <Label htmlFor={`${baseId}-${room.id}`} className='flex-1 cursor-pointer py-2'>
              {room.name}
            </Label>
          </div>
        ))}
      </fieldset>
      <SwitchRow label={t('studioRental:admin.prices.active')} checked={isActive} onChange={setIsActive} />
    </RentalDialog>
  );
}
