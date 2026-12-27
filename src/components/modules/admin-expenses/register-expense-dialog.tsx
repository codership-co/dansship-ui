import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuPencil } from 'react-icons/lu';
import { toast } from 'sonner';

import { MoneyTypesDialog } from '../admin-payments/money-types-dialog';

import { expenseErrorMessage } from './expense-errors';
import { ExpenseFileField } from './expense-file-field';
import { payeeAccount } from './payee-format';
import { PayeePicker } from './payee-picker';
import {
  canPayToday,
  isPaymentReady,
  newPaymentDraft,
  PaymentFields,
  toPaymentPayload,
  type PaymentDraft,
} from './payment-fields';

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@components/ui';
import { DansshipAPI, type ExpenseOptions, type Payee } from '@core/api';

const FORM_ID = 'register-expense-form';
const NO_EVENT = 'none';

interface RegisterExpenseDialogProps {
  options: ExpenseOptions;
  onOptionsChanged: () => Promise<unknown>;
  onClose: () => void;
  onSaved: () => void;
}

/** Registers an expense, already paid or not. Mounted only while open. */
export function RegisterExpenseDialog({ options, onOptionsChanged, onClose, onSaved }: RegisterExpenseDialogProps) {
  const { t } = useTranslation();
  const [keys] = useState(() => ({
    expense: crypto.randomUUID(),
    payment: crypto.randomUUID(),
  }));
  const [payee, setPayee] = useState<Payee | null>(null);
  const [typeId, setTypeId] = useState('');
  const [description, setDescription] = useState('');
  const [eventId, setEventId] = useState(NO_EVENT);
  const [amount, setAmount] = useState('');
  const [support, setSupport] = useState<File | null>(null);
  const [sendsLink, setSendsLink] = useState(true);
  const [isPaid, setIsPaid] = useState(false);
  const [payment, setPayment] = useState<PaymentDraft>(() => newPaymentDraft(options));
  // Until it is typed, what was paid is the whole expense.
  const [isPartial, setIsPartial] = useState(false);
  const [dueOn, setDueOn] = useState('');
  const [isManagingTypes, setIsManagingTypes] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const activeTypes = options.types.filter(type => type.is_active);
  const selectedTypeId = activeTypes.some(type => type.id === typeId) ? typeId : '';
  const draft = isPartial ? payment : { ...payment, amount };
  const isOwed = !isPaid || Number(draft.amount) < Number(amount);
  const usesLink = payee?.kind === 'person' && sendsLink;
  // Their document opens the link. Who has their own account fills the bank data there, not on the link.
  const needsData = usesLink && (!payee.document_number || (!payee.is_editable && !payeeAccount(t, payee)));
  const canSave =
    !needsData &&
    Boolean(payee && selectedTypeId && description.trim()) &&
    Number(amount) > 0 &&
    (!isPaid || (canPayToday(options) && isPaymentReady(draft, options, Number(amount)))) &&
    !isSaving;

  const save = async () => {
    if (!payee) return;

    setIsSaving(true);

    try {
      const supportKey = support && !usesLink ? await DansshipAPI.expensesAdmin.uploadFile(support) : undefined;
      const receiptKey = isPaid && draft.receipt ? await DansshipAPI.expensesAdmin.uploadFile(draft.receipt) : null;
      const result = await DansshipAPI.expensesAdmin.register({
        idempotency_key: keys.expense,
        user_id: payee.kind === 'person' ? payee.id : null,
        company_id: payee.kind === 'company' ? payee.id : null,
        expense_type_id: selectedTypeId,
        event_id: eventId === NO_EVENT ? null : eventId,
        description: description.trim(),
        amount,
        due_on: isOwed && dueOn ? dueOn : null,
        support_file_key: supportKey,
        payment: receiptKey ? toPaymentPayload(draft, keys.payment, receiptKey) : undefined,
      });

      if (!result.ok) {
        toast.error(expenseErrorMessage(t, result.error));

        return;
      }

      const link =
        usesLink && result.data ? await DansshipAPI.expensesAdmin.createCuentaLink(result.data.id, true) : null;

      if (link && !link.ok) toast.warning(t('payments:admin.expenses.cuenta.notSent'));
      else if (link)
        toast.success(t('payments:admin.expenses.cuenta.registeredAndSent', { email: link.data?.sent_to }));
      else toast.success(t('payments:admin.expenses.form.success'));

      onSaved();
    } catch {
      toast.error(t('payments:admin.expenses.uploadFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent aria-describedby={undefined} className='max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{t('payments:admin.expenses.register')}</DialogTitle>
        </DialogHeader>

        {/* Outside the form: it opens its own form. */}
        <PayeePicker payee={payee} onSelect={setPayee} needsData={needsData} />

        <form
          id={FORM_ID}
          className='grid gap-4'
          onSubmit={event => {
            event.preventDefault();

            if (canSave) void save();
          }}
        >
          <div className='grid gap-1.5'>
            <Label htmlFor='expense-type'>{t('payments:admin.expenses.form.type')}</Label>
            <div className='flex items-center gap-2'>
              <div className='min-w-0 flex-1'>
                <Select value={selectedTypeId} onValueChange={setTypeId}>
                  <SelectTrigger id='expense-type'>
                    <SelectValue placeholder={t('payments:admin.income.form.typePlaceholder')} />
                  </SelectTrigger>
                  <SelectContent>
                    {activeTypes.map(type => (
                      <SelectItem key={type.id} value={type.id}>
                        {type.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                color='primary'
                variant='outlined'
                size='small'
                type='button'
                forIcon
                className='size-11 shrink-0'
                aria-label={t('payments:admin.expenses.types.manage')}
                title={t('payments:admin.expenses.types.manage')}
                onClick={() => setIsManagingTypes(true)}
              >
                <LuPencil aria-hidden />
              </Button>
            </div>
          </div>
          <div className='grid gap-1.5'>
            <Label htmlFor='expense-description'>{t('payments:admin.expenses.form.description')}</Label>
            <Input
              id='expense-description'
              maxLength={255}
              value={description}
              onChange={event => setDescription(event.target.value)}
            />
          </div>
          <div className='grid gap-1.5'>
            <Label htmlFor='expense-event'>{t('payments:admin.expenses.form.event')}</Label>
            <Select value={eventId} onValueChange={setEventId}>
              <SelectTrigger id='expense-event'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_EVENT}>{t('payments:admin.expenses.form.noEvent')}</SelectItem>
                {options.events.map(event => (
                  <SelectItem key={event.id} value={event.id}>
                    {event.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className='grid gap-1.5'>
            <Label htmlFor='expense-amount'>{t('payments:admin.expenses.form.amount')}</Label>
            <Input
              id='expense-amount'
              type='number'
              inputMode='numeric'
              min={1}
              value={amount}
              onChange={event => setAmount(event.target.value)}
            />
          </div>
          {payee?.kind === 'person' ? (
            <div className='grid gap-1.5'>
              <Label htmlFor='expense-cuenta'>{t('payments:admin.expenses.cuenta.title')}</Label>
              <Select value={sendsLink ? 'link' : 'file'} onValueChange={value => setSendsLink(value === 'link')}>
                <SelectTrigger id='expense-cuenta'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='link'>{t('payments:admin.expenses.cuenta.byLink')}</SelectItem>
                  <SelectItem value='file'>{t('payments:admin.expenses.cuenta.byFile')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : null}
          {payee && !usesLink ? (
            <ExpenseFileField
              label={t(`payments:admin.expenses.support.${payee.kind}Optional`)}
              value={support}
              onChange={setSupport}
              disabled={isSaving}
            />
          ) : null}
          <div className='grid gap-1.5'>
            <Label htmlFor='expense-paid'>{t('payments:admin.expenses.form.payment')}</Label>
            <Select value={isPaid ? 'paid' : 'owed'} onValueChange={value => setIsPaid(value === 'paid')}>
              <SelectTrigger id='expense-paid'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='owed'>{t('payments:admin.expenses.form.owed')}</SelectItem>
                <SelectItem value='paid'>{t('payments:admin.expenses.form.paid')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {isPaid ? (
            <div className='grid gap-4 rounded-md border border-border p-4'>
              <p className='m-0 font-semibold'>{t('payments:admin.expenses.payment.label')}</p>
              <PaymentFields
                draft={draft}
                options={options}
                onChange={change => {
                  if (change.amount !== undefined) setIsPartial(true);

                  setPayment(current => ({ ...current, ...change }));
                }}
                max={Number(amount)}
                tooMuchText={t('payments:admin.expenses.payment.overAmount')}
                disabled={isSaving}
              />
            </div>
          ) : null}
          {isOwed ? (
            <div className='grid gap-1.5'>
              <Label htmlFor='expense-due'>{t('payments:admin.expenses.form.dueOn')}</Label>
              <Input id='expense-due' type='date' value={dueOn} onChange={event => setDueOn(event.target.value)} />
            </div>
          ) : null}
        </form>

        <DialogFooter>
          <Button color='primary' variant='outlined' type='button' onClick={onClose}>
            {t('payments:admin.income.form.cancel')}
          </Button>
          <Button color='primary' variant='solid' type='submit' form={FORM_ID} disabled={!canSave}>
            {t('payments:admin.expenses.save')}
          </Button>
        </DialogFooter>

        {isManagingTypes ? (
          <MoneyTypesDialog
            title={t('payments:admin.expenses.types.title')}
            description={t('payments:admin.expenses.types.description')}
            types={options.types}
            onCreate={name => DansshipAPI.expensesAdmin.createType({ name })}
            onUpdate={(id, { is_active = true }) => DansshipAPI.expensesAdmin.updateType(id, { is_active })}
            errorMessage={error => expenseErrorMessage(t, error)}
            onClose={() => setIsManagingTypes(false)}
            onChanged={onOptionsChanged}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
