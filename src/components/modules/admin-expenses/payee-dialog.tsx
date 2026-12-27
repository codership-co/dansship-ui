import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { expenseErrorMessage } from './expense-errors';
import { ExpenseFileField } from './expense-file-field';
import { accountTypeLabel } from './payee-format';

import { Checkbox } from '@components/form-fields';
import { TermsLabel } from '@components/forms/simple-person-fields';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { DansshipAPI, type BankAccount, type PayeeAccountType, type Payee, type PersonPayeeData } from '@core/api';

const FORM_ID = 'payee-form';
const DOCUMENT_TYPES = ['CC', 'CE', 'PA'];
const ACCOUNT_TYPES: Array<PayeeAccountType> = ['savings', 'checking', 'bre_b'];

interface PayeeDialogProps {
  /** Empty to create one. */
  payee: Payee | null;
  initialName: string;
  onClose: () => void;
  onSaved: (payee: Payee) => void;
}

/** Creates or completes a person or a company to pay. Mounted only while open. */
export function PayeeDialog({ payee, initialName, onClose, onSaved }: PayeeDialogProps) {
  const { t } = useTranslation();
  const [kind, setKind] = useState<Payee['kind']>(payee?.kind ?? 'person');
  const [name, setName] = useState(payee?.name ?? initialName);
  const [email, setEmail] = useState(payee?.email ?? '');
  const [documentType, setDocumentType] = useState(payee?.document_type ?? 'CC');
  const [documentNumber, setDocumentNumber] = useState(payee?.document_number ?? '');
  const [accountType, setAccountType] = useState<PayeeAccountType>(payee?.account_type ?? 'savings');
  const [bankName, setBankName] = useState(payee?.bank_name ?? '');
  const [accountNumber, setAccountNumber] = useState(payee?.account_number ?? '');
  const [rut, setRut] = useState<File | null>(null);
  const [certificate, setCertificate] = useState<File | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const isPerson = kind === 'person';
  const isKey = accountType === 'bre_b';
  // Their own account: what they saved is changed by them, in their profile.
  const isOwned = Boolean(payee && !payee.is_editable);
  const isLocked = (saved?: string | null) => isOwned && Boolean(saved);
  const canAddFile = (saved?: boolean) => !(isOwned && saved);
  const hasAccount = Boolean(accountNumber.trim() && (isKey || bankName.trim()));
  // A company may have no account; half an account is never saved.
  const isAccountReady = hasAccount || (!isPerson && !accountNumber.trim() && !bankName.trim());
  const canSave =
    Boolean(name.trim() && documentNumber.trim()) &&
    isAccountReady &&
    (!isPerson || Boolean(payee) || (email.includes('@') && accepted)) &&
    !isSaving;

  const upload = (file: File | null) => (file ? DansshipAPI.expensesAdmin.uploadFile(file) : undefined);

  const savePerson = async (account: BankAccount) => {
    const data: PersonPayeeData = {
      full_name: name.trim(),
      document_type: documentType,
      document_number: documentNumber.trim(),
      bank_account: account,
      rut_file_key: await upload(rut),
      bank_certificate_file_key: await upload(isKey ? null : certificate),
    };

    if (payee) return DansshipAPI.expensesAdmin.updatePerson(payee.id, data);

    const result = await DansshipAPI.expensesAdmin.createPerson({
      ...data,
      email: email.trim(),
      terms_accepted: accepted,
    });

    if (result.ok && result.data && !result.data.created) {
      toast.info(t('payments:admin.expenses.payee.existing'));
    }

    return { ...result, data: result.data?.payee };
  };

  const save = async () => {
    setIsSaving(true);

    const account: BankAccount = {
      account_type: accountType,
      account_number: accountNumber.trim(),
      bank_name: isKey ? null : bankName.trim(),
    };
    const company = {
      name: name.trim(),
      nit: documentNumber.trim(),
      bank_account: hasAccount ? account : null,
    };

    try {
      const result = isPerson
        ? await savePerson(account)
        : payee
          ? await DansshipAPI.expensesAdmin.updateCompany(payee.id, company)
          : await DansshipAPI.expensesAdmin.createCompany(company);

      if (!result.ok || !result.data) {
        toast.error(expenseErrorMessage(t, result.error));

        return;
      }

      toast.success(t('payments:admin.expenses.payee.saved'));
      onSaved(result.data);
    } catch {
      toast.error(t('payments:admin.expenses.uploadFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent
        {...(isOwned ? {} : { 'aria-describedby': undefined })}
        className='max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg'
      >
        <DialogHeader>
          <DialogTitle>{t(`payments:admin.expenses.payee.${payee ? 'editTitle' : 'createTitle'}`)}</DialogTitle>
          {isOwned ? <DialogDescription>{t('payments:admin.expenses.payee.owned')}</DialogDescription> : null}
        </DialogHeader>
        <form
          id={FORM_ID}
          className='grid gap-4'
          onSubmit={event => {
            event.preventDefault();

            if (canSave) void save();
          }}
        >
          {payee ? null : (
            <div className='grid gap-1.5'>
              <Label htmlFor='payee-kind'>{t('payments:admin.expenses.payee.kind')}</Label>
              <Select value={kind} onValueChange={value => setKind(value as Payee['kind'])}>
                <SelectTrigger id='payee-kind'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='person'>{t('payments:admin.expenses.payee.person')}</SelectItem>
                  <SelectItem value='company'>{t('payments:admin.expenses.payee.company')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          <div className='grid gap-1.5'>
            <Label htmlFor='payee-name'>
              {t(`payments:admin.expenses.payee.${isPerson ? 'personName' : 'companyName'}`)}
            </Label>
            <Input
              id='payee-name'
              maxLength={255}
              disabled={isOwned}
              value={name}
              onChange={event => setName(event.target.value)}
            />
          </div>
          {isPerson ? (
            <>
              <div className='grid gap-1.5'>
                <Label htmlFor='payee-email'>{t('payments:admin.expenses.payee.email')}</Label>
                <Input
                  id='payee-email'
                  type='email'
                  disabled={Boolean(payee)}
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                />
              </div>
              <div className='grid grid-cols-2 gap-3'>
                <div className='grid gap-1.5'>
                  <Label htmlFor='payee-document-type'>{t('payments:admin.expenses.payee.document')}</Label>
                  <Select
                    value={documentType}
                    onValueChange={setDocumentType}
                    disabled={isLocked(payee?.document_number)}
                  >
                    <SelectTrigger id='payee-document-type'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(DOCUMENT_TYPES.includes(documentType) ? DOCUMENT_TYPES : [...DOCUMENT_TYPES, documentType]).map(
                        value => (
                          <SelectItem key={value} value={value}>
                            {t(`auth:onboarding.documentTypeOptions.${value}`, {
                              defaultValue: value,
                            })}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className='grid gap-1.5'>
                  <Label htmlFor='payee-document'>{t('payments:admin.expenses.payee.documentNumber')}</Label>
                  <Input
                    id='payee-document'
                    maxLength={64}
                    disabled={isLocked(payee?.document_number)}
                    value={documentNumber}
                    onChange={event => setDocumentNumber(event.target.value)}
                  />
                </div>
              </div>
            </>
          ) : (
            <div className='grid gap-1.5'>
              <Label htmlFor='payee-document'>{t('payments:admin.expenses.payee.nit')}</Label>
              <Input
                id='payee-document'
                maxLength={30}
                value={documentNumber}
                onChange={event => setDocumentNumber(event.target.value)}
              />
            </div>
          )}
          <p className='m-0 font-semibold'>
            {t(`payments:admin.expenses.payee.${isPerson ? 'accountTitle' : 'accountTitleOptional'}`)}
          </p>
          <div className='grid grid-cols-2 gap-3'>
            <div className='grid content-start gap-1.5'>
              <Label htmlFor='payee-account-type'>{t('profile:paymentDocuments.accountType')}</Label>
              <Select
                value={accountType}
                onValueChange={value => setAccountType(value as PayeeAccountType)}
                disabled={isLocked(payee?.account_type)}
              >
                <SelectTrigger id='payee-account-type'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACCOUNT_TYPES.map(value => (
                    <SelectItem key={value} value={value}>
                      {accountTypeLabel(t, value)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isKey ? null : (
              <div className='grid content-start gap-1.5'>
                <Label htmlFor='payee-bank'>{t('profile:paymentDocuments.bankName')}</Label>
                <Input
                  id='payee-bank'
                  maxLength={255}
                  disabled={isLocked(payee?.bank_name)}
                  value={bankName}
                  onChange={event => setBankName(event.target.value)}
                />
              </div>
            )}
          </div>
          <div className='grid gap-1.5'>
            <Label htmlFor='payee-account'>{t(`profile:paymentDocuments.${isKey ? 'llave' : 'accountNumber'}`)}</Label>
            <Input
              id='payee-account'
              maxLength={64}
              disabled={isLocked(payee?.account_number)}
              value={accountNumber}
              onChange={event => setAccountNumber(event.target.value)}
            />
          </div>
          {isPerson ? (
            <>
              <div className='grid gap-3 sm:grid-cols-2'>
                {canAddFile(payee?.has_rut) ? (
                  <ExpenseFileField
                    label={t(`payments:admin.expenses.payee.${payee?.has_rut ? 'rutSaved' : 'rut'}`)}
                    value={rut}
                    onChange={setRut}
                    disabled={isSaving}
                  />
                ) : null}
                {!isKey && canAddFile(payee?.has_bank_certificate) ? (
                  <ExpenseFileField
                    label={t(
                      `payments:admin.expenses.payee.${payee?.has_bank_certificate ? 'certificateSaved' : 'certificate'}`,
                    )}
                    value={certificate}
                    onChange={setCertificate}
                    disabled={isSaving}
                  />
                ) : null}
              </div>
              {payee ? null : (
                <>
                  <Checkbox
                    id='payee-terms'
                    name='payee-terms'
                    label={<TermsLabel i18nKey='assisted:event.createPersonTerms' />}
                    checked={accepted}
                    onChange={event => setAccepted(event.target.checked)}
                  />
                  <p className='m-0 text-sm text-muted-foreground'>{t('payments:admin.expenses.payee.accountHelp')}</p>
                </>
              )}
            </>
          ) : null}
        </form>
        <DialogFooter>
          <Button color='primary' variant='outlined' type='button' onClick={onClose}>
            {t('payments:admin.expenses.back')}
          </Button>
          <Button color='primary' variant='solid' type='submit' form={FORM_ID} disabled={!canSave}>
            {t('payments:admin.expenses.payee.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
