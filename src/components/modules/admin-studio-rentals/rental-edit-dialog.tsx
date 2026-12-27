import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { type RentalDate } from '../studio-rental/rental-schedule';

import { isFinalError, rentalAdminErrorText } from './rental-admin-errors';
import { editProblem, hasBalanceTerm, type RentalEditForm, toEditForm, toEditPayload } from './rental-edit';
import { Field, HourSelect, MAX_PRICE_DIGITS, OptionSelect, RentalDialog, SwitchRow } from './rental-form';

import { Input } from '@components/ui';
import { type AdminRental, DansshipAPI, type RentalBalanceTerm } from '@core/api';
import { useCallablePromise } from '@hooks';

const TERMS: Array<RentalBalanceTerm> = ['general', 'first_date', 'last_date', 'custom'];

interface RentalEditDialogProps {
  rental: AdminRental;
  onClose: () => void;
  onSaved: () => void;
  /** The rental changed meanwhile: the list has to be read again. */
  onOutdated: () => void;
}

/** Moves the dates, sets the total or changes when the balance is due. */
export function RentalEditDialog({ rental, onClose, onSaved, onOutdated }: RentalEditDialogProps) {
  const { t } = useTranslation();
  const [form, setForm] = useState(() => toEditForm(rental));
  const [error, setError] = useState<string | null>(null);
  const [isOutdated, setIsOutdated] = useState(false);
  const { call: save, isLoading } = useCallablePromise(
    DansshipAPI.studioRentalAdmin.editRental.bind(DansshipAPI.studioRentalAdmin),
  );

  const change = (changes: Partial<RentalEditForm>) => {
    setForm(current => ({ ...current, ...changes }));
    setError(null);
  };
  const changeDate = (index: number, changes: Partial<RentalDate>) =>
    change({ dates: form.dates.map((date, position) => (position === index ? { ...date, ...changes } : date)) });

  const submit = async () => {
    const problem = editProblem(rental, form);

    if (problem) {
      setError(t(`studioRental:admin.errors.${problem}`));

      return;
    }

    const payload = toEditPayload(rental, form);

    if (!payload) {
      onClose();

      return;
    }

    const result = await save(rental.id, payload);

    if (result.ok) {
      onSaved();

      return;
    }

    setError(rentalAdminErrorText(result.error, t));

    if (isFinalError(result.error)) {
      setIsOutdated(true);
      onOutdated();
    }
  };

  return (
    <RentalDialog
      title={t('studioRental:admin.edit.title')}
      description={t('studioRental:admin.edit.hint')}
      error={error}
      isSaving={isLoading}
      canSave={!isOutdated}
      onSave={() => void submit()}
      onClose={onClose}
    >
      {form.dates.map((date, index) => {
        const title =
          form.dates.length > 1
            ? t('studioRental:admin.detail.dateNumber', { number: index + 1 })
            : t('studioRental:admin.edit.date');

        return (
          <fieldset key={index} className='m-0 grid min-w-0 gap-2 border-0 p-0'>
            <legend className='mb-2 p-0 text-label font-medium'>{title}</legend>
            <Input
              type='date'
              aria-label={t('studioRental:admin.edit.day', { title })}
              value={date.day}
              onChange={event => changeDate(index, { day: event.target.value })}
            />
            <div className='grid grid-cols-2 gap-2'>
              <HourSelect
                label={t('studioRental:admin.edit.from', { title })}
                value={date.start}
                onChange={start => changeDate(index, { start })}
              />
              <HourSelect
                label={t('studioRental:admin.edit.to', { title })}
                value={date.end}
                onChange={end => changeDate(index, { end })}
              />
            </div>
          </fieldset>
        );
      })}
      <Field
        label={t('studioRental:admin.edit.total')}
        hint={rental.can_edit_total ? undefined : t('studioRental:admin.edit.totalLocked')}
      >
        {id => (
          <Input
            id={id}
            inputMode='numeric'
            maxLength={MAX_PRICE_DIGITS}
            disabled={!rental.can_edit_total}
            value={form.total}
            onChange={event => change({ total: event.target.value.replace(/\D/g, '') })}
          />
        )}
      </Field>
      {hasBalanceTerm(rental) ? (
        <>
          <Field label={t('studioRental:admin.terms.label')}>
            {id => (
              <OptionSelect
                id={id}
                value={form.term}
                options={TERMS.map(term => ({ value: term, label: t(`studioRental:admin.terms.${term}`) }))}
                onChange={term => change({ term: term as RentalBalanceTerm })}
              />
            )}
          </Field>
          {form.term === 'custom' ? (
            <Field label={t('studioRental:admin.edit.dueDate')}>
              {id => (
                <Input
                  id={id}
                  type='date'
                  value={form.dueDate}
                  onChange={event => change({ dueDate: event.target.value })}
                />
              )}
            </Field>
          ) : (
            <SwitchRow
              label={t('studioRental:admin.edit.always', { name: rental.person.full_name })}
              checked={form.always}
              onChange={always => change({ always })}
            />
          )}
        </>
      ) : null}
    </RentalDialog>
  );
}
