import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { PersonPicker } from '../admin-assisted/person-picker';
import { toTimeRange } from '../studio-rental/rental-schedule';
import { datesSummary } from '../studio-rental/rental-view';

import { rentalAdminErrorText } from './rental-admin-errors';
import { Field, HourSelect, OptionSelect, RentalDialog } from './rental-form';
import { CELL_LABEL, TABLE_BOX, TABLE_CELL, TABLE_HEAD, TABLE_HEAD_CELL, TABLE_ROW } from './responsive-table';

import { SpinnerLoader } from '@components/loaders';
import { ConfirmDialog } from '@components/modals';
import { Input } from '@components/ui';
import { DansshipAPI, type InternalUse, type InternalUsePayload, type PersonSearchResult } from '@core/api';
import { cn, colombiaToday, toCalendarDay } from '@helpers';
import { useCallablePromise, useDateLocale, usePromise } from '@hooks';

/** «Uso interno»: rooms the academy takes at no charge, for itself or for a person. */
export function InternalUsesPanel() {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const { response, isLoading, reFetch } = usePromise(() => DansshipAPI.studioRentalAdmin.getInternalUses());
  const [isAdding, setIsAdding] = useState(false);
  const [cancelling, setCancelling] = useState<InternalUse | null>(null);
  const { call: cancel, isLoading: isCancelling } = useCallablePromise((id: string) =>
    DansshipAPI.studioRentalAdmin.cancelInternalUse(id),
  );
  const uses = response?.data ?? [];

  const confirmCancel = async () => {
    if (!cancelling) return;

    const { ok, error } = await cancel(cancelling.id);

    if (ok) toast.success(t('studioRental:admin.toast.useCancelled'));
    else toast.error(rentalAdminErrorText(error, t));

    setCancelling(null);
    void reFetch();
  };

  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='m-0 text-sm text-muted-foreground'>{t('studioRental:admin.uses.hint')}</p>
        <Button type='button' color='primary' variant='solid' className='min-h-11' onClick={() => setIsAdding(true)}>
          {t('studioRental:admin.uses.add')}
        </Button>
      </div>
      {response === null && isLoading ? (
        <div className='flex justify-center py-8'>
          <SpinnerLoader />
        </div>
      ) : response?.ok === false || uses.length === 0 ? (
        <p className={cn(TABLE_BOX, 'm-0 px-6 py-10 text-center text-sm')}>
          {t(`studioRental:admin.${response?.ok === false ? 'loadError' : 'uses.empty'}`)}
        </p>
      ) : (
        <div className={TABLE_BOX} data-sentry-mask>
          <table className='block w-full border-collapse text-sm md:table'>
            <thead className={TABLE_HEAD}>
              <tr>
                <th className={TABLE_HEAD_CELL}>{t('studioRental:admin.room')}</th>
                <th className={TABLE_HEAD_CELL}>{t('studioRental:admin.uses.when')}</th>
                <th className={TABLE_HEAD_CELL}>{t('studioRental:admin.uses.who')}</th>
                <th className={TABLE_HEAD_CELL}>{t('studioRental:admin.uses.reason')}</th>
                <th className={TABLE_HEAD_CELL}>
                  <span className='sr-only'>{t('studioRental:admin.rentals.columns.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className='block md:table-row-group'>
              {uses.map(use => {
                const when = datesSummary([use], t, locale);

                return (
                  <tr key={use.id} className={TABLE_ROW}>
                    <td className={cn(TABLE_CELL, 'font-semibold')}>{use.room_name}</td>
                    <td className={TABLE_CELL}>{when}</td>
                    <td className={TABLE_CELL}>
                      <span className={CELL_LABEL}>{t('studioRental:admin.uses.who')}: </span>
                      {use.person?.full_name ?? t('studioRental:admin.uses.academy')}
                    </td>
                    <td className={cn(TABLE_CELL, !use.reason && 'max-md:hidden')}>
                      <span className={CELL_LABEL}>{t('studioRental:admin.uses.reason')}: </span>
                      {use.reason}
                    </td>
                    <td className={cn(TABLE_CELL, 'md:text-right')}>
                      <Button
                        type='button'
                        color='primary'
                        variant='text'
                        size='small'
                        className='min-h-11 max-md:px-0'
                        aria-label={t('studioRental:admin.uses.cancelNamed', { room: use.room_name, when })}
                        onClick={() => setCancelling(use)}
                      >
                        {t('studioRental:admin.uses.cancel')}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {isAdding ? (
        <InternalUseDialog
          onClose={() => setIsAdding(false)}
          onSaved={() => {
            toast.success(t('studioRental:admin.toast.useSaved'));
            setIsAdding(false);
            void reFetch();
          }}
        />
      ) : null}
      <ConfirmDialog
        open={cancelling !== null}
        onOpenChange={open => !open && setCancelling(null)}
        onConfirm={confirmCancel}
        title={t('studioRental:admin.uses.cancelTitle')}
        description={
          cancelling
            ? t('studioRental:admin.uses.cancelText', {
                room: cancelling.room_name,
                when: datesSummary([cancelling], t, locale),
              })
            : null
        }
        confirmLabel={t('studioRental:admin.uses.cancel')}
        cancelLabel={t('studioRental:admin.uses.keep')}
        loadingLabel={t('studioRental:mine.cancelling')}
        confirmVariant='destructive'
        isLoading={isCancelling}
      />
    </div>
  );
}

function InternalUseDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const today = toCalendarDay(colombiaToday());
  const { response: rooms } = usePromise(() => DansshipAPI.studioRental.getRooms());
  const [roomId, setRoomId] = useState('');
  const [day, setDay] = useState('');
  const [start, setStart] = useState(9);
  const [end, setEnd] = useState(11);
  const [isForPerson, setIsForPerson] = useState(false);
  const [person, setPerson] = useState<PersonSearchResult | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { call: save, isLoading } = useCallablePromise((payload: InternalUsePayload) =>
    DansshipAPI.studioRentalAdmin.createInternalUse(payload),
  );

  const problem = () => {
    if (!roomId) return 'missingRoom';

    if (!day) return 'missingDate';

    if (end <= start) return 'invalidHours';

    return isForPerson && !person ? 'missingPerson' : null;
  };

  const submit = async () => {
    const found = problem();

    if (found) {
      setError(t(`studioRental:admin.errors.${found}`));

      return;
    }

    const result = await save({
      room_id: roomId,
      ...toTimeRange({ day, start, end }),
      ...(isForPerson && person ? { user_id: person.id } : {}),
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    });

    if (result.ok) onSaved();
    else setError(rentalAdminErrorText(result.error, t));
  };

  const edit =
    <Value,>(set: (value: Value) => void) =>
    (value: Value) => {
      set(value);
      setError(null);
    };

  return (
    <RentalDialog
      title={t('studioRental:admin.uses.add')}
      error={error}
      isSaving={isLoading}
      saveLabel={t('studioRental:admin.uses.save')}
      onSave={() => void submit()}
      onClose={onClose}
    >
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <Field label={t('studioRental:admin.room')}>
          {id => (
            <OptionSelect
              id={id}
              value={roomId}
              placeholder={t('studioRental:admin.roomPlaceholder')}
              options={(rooms?.data ?? []).map(room => ({ value: room.id, label: room.name }))}
              onChange={edit(setRoomId)}
            />
          )}
        </Field>
        <Field label={t('studioRental:admin.uses.day')}>
          {id => (
            <Input id={id} type='date' min={today} value={day} onChange={event => edit(setDay)(event.target.value)} />
          )}
        </Field>
      </div>
      <div className='grid grid-cols-2 gap-3'>
        <Field label={t('studioRental:admin.from')}>
          {id => <HourSelect id={id} value={start} onChange={edit(setStart)} />}
        </Field>
        <Field label={t('studioRental:admin.to')}>
          {id => <HourSelect id={id} value={end} onChange={edit(setEnd)} />}
        </Field>
      </div>
      <fieldset className='m-0 min-w-0 border-0 p-0'>
        <legend className='mb-2 p-0 text-label font-medium'>{t('studioRental:admin.uses.forWhom')}</legend>
        <div className='flex w-fit gap-1 rounded-lg border border-border p-1'>
          {[false, true].map(value => (
            <button
              key={String(value)}
              type='button'
              aria-pressed={isForPerson === value}
              className={cn(
                'min-h-11 cursor-pointer rounded-md px-3.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                isForPerson === value ? 'bg-primary-100 font-semibold text-primary' : 'text-muted-foreground',
              )}
              onClick={() => edit(setIsForPerson)(value)}
            >
              {t(`studioRental:admin.uses.${value ? 'person' : 'academy'}`)}
            </button>
          ))}
        </div>
      </fieldset>
      {isForPerson ? <PersonPicker person={person} onSelect={edit(setPerson)} /> : null}
      <Field label={t('studioRental:admin.uses.reasonOptional')}>
        {id => (
          <Input
            id={id}
            maxLength={255}
            placeholder={t('studioRental:admin.uses.reasonPlaceholder')}
            value={reason}
            onChange={event => setReason(event.target.value)}
          />
        )}
      </Field>
    </RentalDialog>
  );
}
