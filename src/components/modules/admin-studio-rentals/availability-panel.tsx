import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { rentalAdminErrorText } from './rental-admin-errors';
import { Field, hourLabel, HourSelect, OptionSelect, RentalDialog, SwitchRow } from './rental-form';
import { clockToHour, hourToClock, overlapsBlock, roomLack } from './rental-readiness';
import { useRentalSetup } from './use-rental-setup';

import { SpinnerLoader } from '@components/loaders';
import { DialogFooter, Input } from '@components/ui';
import { DansshipAPI, type DayOfWeek, type RoomAvailabilityBlock } from '@core/api';
import { cn } from '@helpers';
import { useCallablePromise } from '@hooks';

const DAYS: Array<DayOfWeek> = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

/** «Horarios para rentar»: the weekly hours each room can be rented at. */
export function AvailabilityPanel({ onSeePrices }: { onSeePrices: () => void }) {
  const { t } = useTranslation();
  const { setup, isLoading, hasError, reload } = useRentalSetup();
  const [chosenRoom, setChosenRoom] = useState('');
  const [editing, setEditing] = useState<RoomAvailabilityBlock | 'new' | null>(null);

  if (hasError) return <p className='m-0 py-8 text-center text-sm'>{t('studioRental:admin.loadError')}</p>;

  if (!setup) {
    return (
      <div className='flex justify-center py-8'>
        <SpinnerLoader />
      </div>
    );
  }

  const room = setup.catalog.rooms.find(({ id }) => id === chosenRoom) ?? setup.catalog.rooms[0];

  if (!room) return <p className='m-0 py-8 text-center text-sm'>{t('studioRental:admin.noRooms')}</p>;

  const blocks = setup.blocks.filter(block => block.room_id === room.id);
  const lack = roomLack(room, setup.blocks);

  return (
    <div className={cn('grid grid-cols-[minmax(0,1fr)] gap-4', isLoading && 'opacity-60')}>
      <div className='flex flex-wrap items-end justify-between gap-3'>
        <div className='w-full sm:w-64'>
          <Field label={t('studioRental:admin.room')}>
            {id => (
              <OptionSelect
                id={id}
                value={room.id}
                options={setup.catalog.rooms.map(item => ({ value: item.id, label: item.name }))}
                onChange={setChosenRoom}
              />
            )}
          </Field>
        </div>
        <Button type='button' color='primary' variant='solid' className='min-h-11' onClick={() => setEditing('new')}>
          {t('studioRental:admin.hours.add')}
        </Button>
      </div>
      <p className='m-0 text-sm text-muted-foreground'>{t('studioRental:admin.hours.hint')}</p>
      {lack ? (
        <div className='flex flex-wrap items-center justify-between gap-3 rounded-xl bg-warning-100 px-4 py-3.5 text-sm font-medium text-warning-800'>
          <span>
            {t('studioRental:admin.hours.notReady', { name: room.name, lack: t(`studioRental:admin.lack.${lack}`) })}
          </span>
          {lack === 'hours' ? null : (
            <Button
              type='button'
              color='primary'
              variant='outlined'
              size='small'
              className='min-h-11 bg-white'
              onClick={onSeePrices}
            >
              {t('studioRental:admin.hours.seePrices')}
            </Button>
          )}
        </div>
      ) : null}
      <ul className='m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-2 p-0 lg:grid-cols-7'>
        {DAYS.map(day => {
          const dayBlocks = blocks
            .filter(block => block.day_of_week === day)
            .sort((left, right) => left.start_time.localeCompare(right.start_time));

          return (
            <li
              key={day}
              className='grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 rounded-xl border border-border bg-white p-3 lg:flex lg:min-h-48 lg:flex-col lg:items-stretch'
            >
              <h3 className='m-0 font-main text-sm font-semibold'>{t(`common:days.${day}`)}</h3>
              <div className='grid gap-1.5'>
                {dayBlocks.length === 0 ? (
                  <span className='text-sm text-muted-foreground'>{t('studioRental:admin.hours.none')}</span>
                ) : null}
                {dayBlocks.map(block => {
                  const hours = `${hourLabel(clockToHour(block.start_time))} – ${hourLabel(clockToHour(block.end_time))}`;

                  return (
                    <button
                      key={block.id}
                      type='button'
                      aria-label={t('studioRental:admin.hours.editNamed', { day: t(`common:days.${day}`), hours })}
                      className={cn(
                        'min-h-11 w-full cursor-pointer rounded-lg border px-2.5 py-2 text-left text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                        block.is_active
                          ? 'border-primary bg-primary-50 text-primary'
                          : 'border-dashed border-gray-500 bg-white text-muted-foreground',
                      )}
                      onClick={() => setEditing(block)}
                    >
                      {hours}
                      {block.is_active ? null : ` · ${t('studioRental:admin.off')}`}
                    </button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
      {editing ? (
        <BlockDialog
          key={editing === 'new' ? 'new' : editing.id}
          roomId={room.id}
          block={editing === 'new' ? null : editing}
          blocks={blocks}
          onClose={() => setEditing(null)}
          onSaved={message => {
            toast.success(t(`studioRental:admin.toast.${message}`));
            setEditing(null);
            void reload();
          }}
        />
      ) : null}
    </div>
  );
}

interface BlockDialogProps {
  roomId: string;
  block: RoomAvailabilityBlock | null;
  blocks: Array<RoomAvailabilityBlock>;
  onClose: () => void;
  onSaved: (message: 'hoursSaved' | 'hoursDeleted') => void;
}

function BlockDialog({ roomId, block, blocks, onClose, onSaved }: BlockDialogProps) {
  const { t } = useTranslation();
  const [day, setDay] = useState<DayOfWeek>(block?.day_of_week ?? 'monday');
  const [start, setStart] = useState(block ? clockToHour(block.start_time) : 8);
  const [end, setEnd] = useState(block ? clockToHour(block.end_time, true) : 12);
  const [notes, setNotes] = useState(block?.notes ?? '');
  const [isActive, setIsActive] = useState(block?.is_active ?? true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { call: save, isLoading: isSaving } = useCallablePromise(() => {
    const payload = {
      day_of_week: day,
      start_time: hourToClock(start),
      end_time: hourToClock(end),
      is_active: isActive,
      notes: notes.trim() || null,
    };

    return block
      ? DansshipAPI.studioRentalAdmin.updateAvailabilityBlock(block.id, payload)
      : DansshipAPI.studioRentalAdmin.createAvailabilityBlock({ room_id: roomId, ...payload });
  });
  const { call: remove, isLoading: isRemoving } = useCallablePromise((id: string) =>
    DansshipAPI.studioRentalAdmin.deleteAvailabilityBlock(id),
  );

  const submit = async () => {
    if (end <= start) {
      setError(t('studioRental:admin.errors.invalidHours'));

      return;
    }

    if (overlapsBlock({ id: block?.id, day_of_week: day, start, end }, blocks)) {
      setError(t('studioRental:admin.errors.overlap'));

      return;
    }

    const result = await save();

    if (result.ok) onSaved('hoursSaved');
    else setError(rentalAdminErrorText(result.error, t));
  };

  const submitDelete = async () => {
    if (!block) return;

    const result = await remove(block.id);

    if (result.ok) onSaved('hoursDeleted');
    else setError(rentalAdminErrorText(result.error, t));
  };

  if (isDeleting) {
    return (
      <RentalDialog
        title={t('studioRental:admin.hours.deleteTitle')}
        description={t('studioRental:admin.hours.deleteText')}
        error={error}
        isSaving={isRemoving}
        saveLabel={t('studioRental:admin.hours.delete')}
        saveColor='alert'
        onSave={() => void submitDelete()}
        onClose={onClose}
      />
    );
  }

  return (
    <RentalDialog
      title={t(`studioRental:admin.hours.${block ? 'edit' : 'add'}`)}
      error={error}
      isSaving={isSaving}
      onSave={() => void submit()}
      onClose={onClose}
      footer={
        <DialogFooter>
          {block ? (
            <Button
              type='button'
              color='alert'
              variant='text'
              className='min-h-11 justify-center sm:mr-auto'
              disabled={isSaving}
              onClick={() => {
                setError(null);
                setIsDeleting(true);
              }}
            >
              {t('studioRental:admin.hours.delete')}
            </Button>
          ) : null}
          <Button
            type='button'
            color='primary'
            variant='outlined'
            className='min-h-11 justify-center'
            disabled={isSaving}
            onClick={onClose}
          >
            {t('common:cancel')}
          </Button>
          <Button
            type='submit'
            color='primary'
            variant='solid'
            className='min-h-11 justify-center'
            isLoading={isSaving}
          >
            {t('common:save')}
          </Button>
        </DialogFooter>
      }
    >
      <Field label={t('studioRental:admin.hours.day')}>
        {id => (
          <OptionSelect
            id={id}
            value={day}
            options={DAYS.map(value => ({ value, label: t(`common:days.${value}`) }))}
            onChange={value => {
              setDay(value as DayOfWeek);
              setError(null);
            }}
          />
        )}
      </Field>
      <div className='grid grid-cols-2 gap-3'>
        <Field label={t('studioRental:admin.from')}>
          {id => (
            <HourSelect
              id={id}
              value={start}
              onChange={hour => {
                setStart(hour);
                setError(null);
              }}
            />
          )}
        </Field>
        <Field label={t('studioRental:admin.to')}>
          {id => (
            <HourSelect
              id={id}
              value={end}
              onChange={hour => {
                setEnd(hour);
                setError(null);
              }}
            />
          )}
        </Field>
      </div>
      <Field label={t('studioRental:admin.hours.notes')}>
        {id => <Input id={id} maxLength={255} value={notes} onChange={event => setNotes(event.target.value)} />}
      </Field>
      <SwitchRow label={t('studioRental:admin.hours.active')} checked={isActive} onChange={setIsActive} />
    </RentalDialog>
  );
}
