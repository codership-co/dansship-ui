import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { PersonPicker } from '../admin-assisted/person-picker';

import { rentalAdminErrorText } from './rental-admin-errors';
import { Field, OptionSelect, RentalDialog } from './rental-form';
import { TABLE_BOX } from './responsive-table';

import { DansshipAPI, type PersonSearchResult, type RentalBalanceTerm, type RentalPersonTerm } from '@core/api';
import { useCallablePromise, usePromise } from '@hooks';

/** A fixed date only makes sense for one rental. */
const TERMS: Array<RentalBalanceTerm> = ['general', 'first_date', 'last_date'];

/** People who pay the balance later than the general rule. */
export function PersonTerms() {
  const { t } = useTranslation();
  const { response, reFetch } = usePromise(() => DansshipAPI.studioRentalAdmin.getPersonTerms());
  const [editing, setEditing] = useState<RentalPersonTerm | 'new' | null>(null);
  const terms = response?.data ?? [];

  return (
    <section className='grid grid-cols-[minmax(0,1fr)] gap-3'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h3 className='m-0 font-main text-lg font-semibold'>{t('studioRental:admin.terms.title')}</h3>
          <p className='m-0 text-sm text-muted-foreground'>{t('studioRental:admin.terms.hint')}</p>
        </div>
        <Button
          type='button'
          color='primary'
          variant='outlined'
          size='small'
          className='min-h-11'
          onClick={() => setEditing('new')}
        >
          {t('studioRental:admin.terms.add')}
        </Button>
      </div>
      {response?.ok === false ? <p className='m-0 text-sm'>{t('studioRental:admin.loadError')}</p> : null}
      {terms.length > 0 ? (
        <ul className={`m-0 list-none p-0 text-sm ${TABLE_BOX}`} data-sentry-mask>
          {terms.map(term => (
            <li
              key={term.person.id}
              className='flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-2 last:border-b-0'
            >
              <div className='min-w-0 flex-1 basis-56'>
                <strong className='block font-semibold'>{term.person.full_name}</strong>
                {t(`studioRental:admin.terms.${term.balance_term}`)}
              </div>
              <Button
                type='button'
                color='primary'
                variant='text'
                size='small'
                className='min-h-11 max-md:px-0'
                aria-label={t('studioRental:admin.editNamed', { name: term.person.full_name })}
                onClick={() => setEditing(term)}
              >
                {t('studioRental:admin.editAction')}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {editing ? (
        <PersonTermDialog
          current={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            toast.success(t('studioRental:admin.toast.termSaved'));
            setEditing(null);
            void reFetch();
          }}
        />
      ) : null}
    </section>
  );
}

function PersonTermDialog({
  current,
  onClose,
  onSaved,
}: {
  current: RentalPersonTerm | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [person, setPerson] = useState<PersonSearchResult | null>(current?.person ?? null);
  const [term, setTerm] = useState<RentalBalanceTerm>(current?.balance_term ?? 'last_date');
  const [error, setError] = useState<string | null>(null);
  const { call: save, isLoading } = useCallablePromise((userId: string) =>
    DansshipAPI.studioRentalAdmin.setPersonTerm(userId, term),
  );

  const submit = async () => {
    if (!person) {
      setError(t('studioRental:admin.errors.missingPerson'));

      return;
    }

    const result = await save(person.id);

    if (result.ok) onSaved();
    else setError(rentalAdminErrorText(result.error, t));
  };

  return (
    <RentalDialog
      title={current ? current.person.full_name : t('studioRental:admin.terms.add')}
      description={t('studioRental:admin.terms.dialogHint')}
      error={error}
      isSaving={isLoading}
      onSave={() => void submit()}
      onClose={onClose}
    >
      {current ? null : (
        <PersonPicker
          person={person}
          onSelect={next => {
            setPerson(next);
            setError(null);
          }}
        />
      )}
      <Field label={t('studioRental:admin.terms.label')}>
        {id => (
          <OptionSelect
            id={id}
            value={term}
            options={TERMS.map(value => ({ value, label: t(`studioRental:admin.terms.${value}`) }))}
            onChange={value => setTerm(value as RentalBalanceTerm)}
          />
        )}
      </Field>
    </RentalDialog>
  );
}
