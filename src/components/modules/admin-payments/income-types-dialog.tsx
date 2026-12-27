import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { incomeErrorMessage } from './income-errors';

import {
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@components/ui';
import { DansshipAPI, type IncomeType } from '@core/api';

interface IncomeTypesDialogProps {
  types: Array<IncomeType>;
  onClose: () => void;
  onChanged: () => Promise<unknown>;
}

/** Adds income types, turns them off and says which ones are sales. */
export function IncomeTypesDialog({ types, onClose, onChanged }: IncomeTypesDialogProps) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const run = async (request: () => ReturnType<typeof DansshipAPI.financeAdmin.createIncomeType>) => {
    setIsSaving(true);

    try {
      const result = await request();

      if (!result.ok) {
        toast.error(incomeErrorMessage(t, result.error));

        return false;
      }

      await onChanged();

      return true;
    } finally {
      setIsSaving(false);
    }
  };
  const update = (type: IncomeType, change: Partial<IncomeType>) =>
    void run(() => DansshipAPI.financeAdmin.updateIncomeType(type.id, change));
  const add = async () => {
    const created = await run(() =>
      DansshipAPI.financeAdmin.createIncomeType({ name: name.trim(), is_invoiceable: false }),
    );

    if (created) setName('');
  };

  return (
    <Dialog open onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent className='max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{t('payments:admin.income.types.title')}</DialogTitle>
          <DialogDescription>{t('payments:admin.income.types.description')}</DialogDescription>
        </DialogHeader>
        <ul className='m-0 grid list-none p-0'>
          {types.map(type => (
            <li
              key={type.id}
              className='flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border py-2'
            >
              <span className='flex-1 basis-28 font-semibold'>
                {type.is_active ? type.name : t('payments:admin.income.types.inactive', { name: type.name })}
              </span>
              <span className='flex items-center gap-2'>
                <Checkbox
                  id={`income-type-${type.id}`}
                  checked={type.is_invoiceable}
                  disabled={isSaving}
                  aria-label={`${t('payments:admin.income.types.invoiceable')}: ${type.name}`}
                  onCheckedChange={checked => update(type, { is_invoiceable: checked === true })}
                />
                <label htmlFor={`income-type-${type.id}`} className='m-0 text-sm'>
                  {t('payments:admin.income.types.invoiceable')}
                </label>
              </span>
              <Button
                color='primary'
                variant='text'
                size='small'
                type='button'
                className='ml-auto'
                disabled={isSaving}
                onClick={() => update(type, { is_active: !type.is_active })}
              >
                {t(`payments:admin.income.types.${type.is_active ? 'deactivate' : 'activate'}`)}
              </Button>
            </li>
          ))}
        </ul>
        <form
          className='grid gap-4'
          onSubmit={event => {
            event.preventDefault();

            if (name.trim() && !isSaving) void add();
          }}
        >
          <div className='grid gap-1.5'>
            <Label htmlFor='income-type-name'>{t('payments:admin.income.types.newType')}</Label>
            <Input id='income-type-name' maxLength={80} value={name} onChange={event => setName(event.target.value)} />
          </div>
          <DialogFooter>
            <Button color='primary' variant='outlined' type='button' onClick={onClose}>
              {t('payments:admin.income.types.back')}
            </Button>
            <Button color='primary' variant='solid' type='submit' disabled={!name.trim() || isSaving}>
              {t('payments:admin.income.types.add')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
