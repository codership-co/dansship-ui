import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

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

/** A type of income or of expense the admin manages. */
interface MoneyType {
  id: string;
  name: string;
  is_active: boolean;
  /** Only income types: a sale. */
  is_invoiceable?: boolean;
}

type Result = { ok: boolean; error?: unknown };

interface MoneyTypesDialogProps<T extends MoneyType> {
  title: string;
  description: string;
  types: Array<T>;
  onCreate: (name: string) => Promise<Result>;
  onUpdate: (id: string, change: Partial<Pick<MoneyType, 'is_active' | 'is_invoiceable'>>) => Promise<Result>;
  errorMessage: (error: unknown) => string;
  onClose: () => void;
  onChanged: () => Promise<unknown>;
}

/** Adds types, turns them off and, for income, says which ones are sales. */
export function MoneyTypesDialog<T extends MoneyType>({
  title,
  description,
  types,
  onCreate,
  onUpdate,
  errorMessage,
  onClose,
  onChanged,
}: MoneyTypesDialogProps<T>) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const run = async (request: () => Promise<Result>) => {
    setIsSaving(true);

    try {
      const result = await request();

      if (!result.ok) {
        toast.error(errorMessage(result.error));

        return false;
      }

      await onChanged();

      return true;
    } finally {
      setIsSaving(false);
    }
  };
  const update = (type: T, change: Parameters<typeof onUpdate>[1]) => void run(() => onUpdate(type.id, change));
  const add = async () => {
    const created = await run(() => onCreate(name.trim()));

    if (created) setName('');
  };

  return (
    <Dialog open onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent className='max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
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
              {type.is_invoiceable === undefined ? null : (
                <span className='flex items-center gap-2'>
                  <Checkbox
                    id={`money-type-${type.id}`}
                    checked={type.is_invoiceable}
                    disabled={isSaving}
                    aria-label={`${t('payments:admin.income.types.invoiceable')}: ${type.name}`}
                    onCheckedChange={checked => update(type, { is_invoiceable: checked === true })}
                  />
                  <label htmlFor={`money-type-${type.id}`} className='m-0 text-sm'>
                    {t('payments:admin.income.types.invoiceable')}
                  </label>
                </span>
              )}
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
            <Label htmlFor='money-type-name'>{t('payments:admin.income.types.newType')}</Label>
            <Input id='money-type-name' maxLength={80} value={name} onChange={event => setName(event.target.value)} />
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
