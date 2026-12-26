import { Button } from 'polpo/components';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { SpinnerLoader } from '@components/loaders';
import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@components/ui';
import {
  type AdminCancelInternalReservedUsePayload,
  DansshipAPI,
  type InternalReservedUseCreatePayload,
} from '@core/api';
import { formatDateTime } from '@helpers';
import { useCallablePromise, usePromise } from '@hooks';

function toDateTimeLocal(date: Date): string {
  const pad = (value: number) => `${value}`.padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function InternalReservedUsePanel() {
  const { t } = useTranslation();
  const now = new Date();
  const startDefault = toDateTimeLocal(now);
  const endDefault = toDateTimeLocal(new Date(now.getTime() + 60 * 60 * 1000));

  const [roomId, setRoomId] = useState('');
  const [startAt, setStartAt] = useState(startDefault);
  const [endAt, setEndAt] = useState(endDefault);

  const { response: rooms } = usePromise(() => DansshipAPI.studioRental.getRooms());
  const { response: internalReservedUses, isLoading: isLoadingInternalReservedUses } = usePromise(() =>
    DansshipAPI.studioRentalAdmin.adminListInternalReservedUses(),
  );

  const { call: createInternalReservedUsePromise, isLoading: isCreatingInternalReservedUse } = useCallablePromise(
    (payload: InternalReservedUseCreatePayload) =>
      DansshipAPI.studioRentalAdmin.adminCreateInternalReservedUse(payload),
  );
  const { call: cancelInternalReservedUsePromise, isLoading: isCancelingInternalReservedUse } = useCallablePromise(
    (id: string, payload?: AdminCancelInternalReservedUsePayload) =>
      DansshipAPI.studioRentalAdmin.adminCancelInternalReservedUse(id, payload),
  );

  const createInternalReservedUse = useCallback(
    async (payload: InternalReservedUseCreatePayload) => {
      const { ok } = await createInternalReservedUsePromise(payload);

      if (ok) {
        toast.success(t('studioRental:toast.reservedUseCreated'));
      } else {
        toast.error(t('studioRental:toast.reservedUseCreateFailed'));
      }
    },
    [createInternalReservedUsePromise, t],
  );

  const cancelInternalReservedUse = useCallback(
    async (id: string, payload?: AdminCancelInternalReservedUsePayload) => {
      const { ok } = await cancelInternalReservedUsePromise(id, payload);

      if (ok) {
        toast.success(t('studioRental:toast.reservedUseCancelled'));
      } else {
        toast.error(t('studioRental:toast.reservedUseCancelFailed'));
      }
    },
    [cancelInternalReservedUsePromise, t],
  );

  const roomNameById = useMemo(() => {
    const dictionary: Record<string, string> = {};
    (rooms?.data ?? []).forEach(room => {
      dictionary[room.id] = room.name;
    });

    return dictionary;
  }, [rooms?.data]);

  const handleCreate = async () => {
    if (!roomId || !startAt || !endAt) {
      return;
    }

    await createInternalReservedUse({
      slots: [
        {
          room_id: roomId,
          start_time: new Date(startAt).toISOString(),
          end_time: new Date(endAt).toISOString(),
        },
      ],
    });

    setRoomId('');
  };

  return (
    <div className='space-y-4'>
      <div className='rounded-[calc(var(--radius)+4px)] bg-surface-container-low p-4 shadow-sm'>
        <h3 className='text-primary'>{t('studioRental:admin.reservedUse.title')}</h3>
        <p className='mt-1 text-sm text-muted-foreground'>{t('studioRental:admin.reservedUse.subtitle')}</p>

        <div className='mt-4 grid gap-3 md:grid-cols-3'>
          <div>
            <label className='text-xs font-medium uppercase text-muted-foreground'>
              {t('studioRental:admin.rules.room', { defaultValue: 'Room' })}
            </label>
            <Select value={roomId} onValueChange={setRoomId}>
              <SelectTrigger>
                <SelectValue placeholder={t('studioRental:admin.reservedUse.roomPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {(rooms?.data ?? []).map(room => (
                  <SelectItem key={room.id} value={room.id}>
                    {room.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className='text-xs font-medium uppercase text-muted-foreground'>
              {t('studioRental:admin.reservedUse.startAt')}
            </label>
            <Input type='datetime-local' value={startAt} onChange={event => setStartAt(event.target.value)} />
          </div>

          <div>
            <label className='text-xs font-medium uppercase text-muted-foreground'>
              {t('studioRental:admin.reservedUse.endAt')}
            </label>
            <Input type='datetime-local' value={endAt} onChange={event => setEndAt(event.target.value)} />
          </div>
        </div>

        <div className='mt-4'>
          <Button
            color='primary'
            variant='solid'
            onClick={() => {
              void handleCreate();
            }}
            disabled={!roomId || !startAt || !endAt || isCreatingInternalReservedUse}
          >
            {isCreatingInternalReservedUse
              ? t('studioRental:admin.reservedUse.creating')
              : t('studioRental:admin.reservedUse.create')}
          </Button>
        </div>
      </div>

      {isLoadingInternalReservedUses ? (
        <SpinnerLoader message={t('studioRental:admin.reservedUse.loading')} />
      ) : !internalReservedUses?.ok ? (
        <p className='rounded-(--radius) bg-error-container px-3 py-2 text-sm text-alert'>
          {t('studioRental:admin.reservedUse.loadError')}
        </p>
      ) : (internalReservedUses.data ?? []).length === 0 ? (
        <p className='text-sm text-muted-foreground'>{t('studioRental:admin.reservedUse.empty')}</p>
      ) : (
        <div className='space-y-2'>
          {(internalReservedUses.data ?? []).map(request => {
            const firstSlot = request.slots[0];
            const roomName = firstSlot ? (roomNameById[firstSlot.room_id] ?? firstSlot.room_id) : '-';

            return (
              <div key={request.id} className='rounded-(--radius) bg-secondary-100 px-4 py-3 shadow-sm'>
                <div className='flex flex-col gap-2 md:flex-row md:items-center md:justify-between'>
                  <div>
                    <p className='text-sm font-semibold text-foreground'>#{request.id.slice(0, 8)}</p>
                    <p className='text-xs text-muted-foreground'>
                      {t('studioRental:admin.reservedUse.room')}: {roomName}
                    </p>
                    <p className='text-xs text-muted-foreground'>
                      {firstSlot
                        ? `${formatDateTime(firstSlot.start_time, 'es')} - ${formatDateTime(firstSlot.end_time, 'es')}`
                        : t('studioRental:admin.reservedUse.noSlots')}
                    </p>
                  </div>

                  <Button
                    color='primary'
                    variant='outlined'
                    size='small'
                    onClick={() => {
                      const shouldCancel = window.confirm(t('studioRental:admin.reservedUse.cancelConfirm'));

                      if (!shouldCancel) {
                        return;
                      }

                      void cancelInternalReservedUse(request.id);
                    }}
                    disabled={isCancelingInternalReservedUse}
                  >
                    {t('studioRental:admin.reservedUse.cancel')}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
