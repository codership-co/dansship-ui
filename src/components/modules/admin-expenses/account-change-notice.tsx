import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { expenseErrorMessage } from './expense-errors';
import { payeeAccount } from './payee-format';

import { DansshipAPI, type Payee } from '@core/api';

interface AccountChangeNoticeProps {
  payee: Payee;
  onConfirmed: () => void;
}

/** Their account was changed from a link: nothing is paid until finance checks it with them. */
export function AccountChangeNotice({ payee, onConfirmed }: AccountChangeNoticeProps) {
  const { t } = useTranslation();
  const [isSaving, setIsSaving] = useState(false);
  const changeId = payee.account_change_id;

  if (!changeId) return null;

  const confirm = async () => {
    setIsSaving(true);

    const result = await DansshipAPI.expensesAdmin.confirmAccountChange(changeId);

    setIsSaving(false);

    if (!result.ok) {
      toast.error(expenseErrorMessage(t, result.error));

      return;
    }

    toast.success(t('payments:admin.expenses.accountChange.confirmed'));
    onConfirmed();
  };

  return (
    <div role='status' className='grid gap-2 rounded-md border border-warning bg-warning/10 p-3 text-sm'>
      <strong>{t('payments:admin.expenses.accountChange.title')}</strong>
      <p className='m-0 break-words'>
        {t('payments:admin.expenses.accountChange.text', { account: payeeAccount(t, payee) })}
      </p>
      <Button
        color='primary'
        variant='outlined'
        size='small'
        type='button'
        className='justify-self-start'
        disabled={isSaving}
        onClick={() => void confirm()}
      >
        {t('payments:admin.expenses.accountChange.confirm')}
      </Button>
    </div>
  );
}
