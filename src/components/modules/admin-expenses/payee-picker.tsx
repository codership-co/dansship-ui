import { Button } from 'polpo/components';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AccountChangeNotice } from './account-change-notice';
import { PayeeDialog } from './payee-dialog';
import { payeeDocument } from './payee-format';

import { Input, Label } from '@components/ui';
import { DansshipAPI, type Payee } from '@core/api';
import { usePromise } from '@hooks';

const SEARCH_DEBOUNCE_MS = 300;

interface PayeePickerProps {
  payee: Payee | null;
  onSelect: (payee: Payee | null) => void;
  /** Their document or account is missing to send the link. */
  needsData?: boolean;
}

/** Finds who is paid, a person or a company, or creates them. Keep it outside other forms. */
export function PayeePicker({ payee, onSelect, needsData = false }: PayeePickerProps) {
  const { t } = useTranslation();
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(input.trim()), SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [input]);

  const { response } = usePromise(() => DansshipAPI.expensesAdmin.searchPayees(query), Boolean(query) && !payee, [
    query,
    payee?.id,
  ]);
  const found = response?.ok ? (response.data ?? []) : [];
  const describe = (item: Payee) => payeeDocument(item) ?? item.email ?? t('payments:admin.expenses.payee.noDocument');

  const dialog = isEditing ? (
    <PayeeDialog
      payee={payee}
      initialName={input.trim()}
      onClose={() => setIsEditing(false)}
      onSaved={saved => {
        setIsEditing(false);
        onSelect(saved);
      }}
    />
  ) : null;

  if (payee) {
    return (
      <div className='grid gap-1.5'>
        <p className='m-0 text-label font-medium'>{t('payments:admin.expenses.payee.label')}</p>
        <div className='grid min-w-0 rounded-md border border-border px-3 py-2'>
          <span className='break-words'>{payee.name}</span>
          <span className='break-words text-sm text-muted-foreground'>{describe(payee)}</span>
        </div>
        <div className='flex flex-wrap gap-2'>
          <Button color='primary' variant='text' size='small' type='button' onClick={() => onSelect(null)}>
            {t('payments:admin.expenses.payee.change')}
          </Button>
          <Button color='primary' variant='text' size='small' type='button' onClick={() => setIsEditing(true)}>
            {t('payments:admin.expenses.payee.edit')}
          </Button>
        </div>
        <AccountChangeNotice payee={payee} onConfirmed={() => onSelect({ ...payee, account_change_id: null })} />
        {needsData ? (
          <p role='status' className='m-0 rounded-md border border-warning bg-warning/10 p-3 text-sm'>
            {t('payments:admin.expenses.cuenta.missingData')}
          </p>
        ) : null}
        {dialog}
      </div>
    );
  }

  return (
    <div className='grid gap-1.5'>
      <Label htmlFor='expense-payee'>{t('payments:admin.expenses.payee.label')}</Label>
      <Input
        id='expense-payee'
        autoComplete='off'
        placeholder={t('payments:admin.expenses.payee.placeholder')}
        value={input}
        onChange={event => setInput(event.target.value)}
      />
      {query && response ? (
        <ul className='m-0 grid list-none rounded-md border border-border p-0'>
          {response.ok ? null : (
            <li role='alert' className='px-3 py-2 text-sm text-alert'>
              {t('payments:admin.expenses.payee.searchFailed')}
            </li>
          )}
          {found.map(item => (
            <li key={item.id}>
              <button
                type='button'
                className='grid w-full px-3 py-2 text-left text-sm hover:bg-gray-100'
                onClick={() => {
                  onSelect(item);
                  setInput('');
                }}
              >
                <span className='break-words font-medium'>{item.name}</span>
                <span className='break-words text-muted-foreground'>{describe(item)}</span>
              </button>
            </li>
          ))}
          <li>
            <Button color='primary' variant='text' size='small' type='button' onClick={() => setIsEditing(true)}>
              {t('payments:admin.expenses.payee.create', {
                name: input.trim(),
              })}
            </Button>
          </li>
        </ul>
      ) : null}
      {dialog}
    </div>
  );
}
