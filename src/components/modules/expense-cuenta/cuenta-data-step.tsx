import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';

import { BankAccountFields } from '../admin-expenses/bank-account-fields';
import { PaymentFileCard } from '../profile/payment-document-files';

import { EMPTY_ACCOUNT, isAccountReady, maskedAccount, type CuentaDraft } from './cuenta-draft';

import { Input, Label } from '@components/ui';
import { PaymentProofContentTypesList, type CuentaFileKind, type CuentaLinkView } from '@core/api';
import { formatPrice } from '@helpers';

const FILE_TYPES = [...PaymentProofContentTypesList, 'application/pdf'];

interface CuentaDataStepProps {
  cuenta: CuentaLinkView;
  draft: CuentaDraft;
  uploading: CuentaFileKind | null;
  onChange: (change: Partial<CuentaDraft>) => void;
  onUpload: (kind: CuentaFileKind, file: File) => void;
  onNext: () => void;
}

/** The person's data, where they are paid and their documents. */
export function CuentaDataStep({ cuenta, draft, uploading, onChange, onUpload, onNext }: CuentaDataStepProps) {
  const { t } = useTranslation();
  const hasRut = cuenta.has_rut || Boolean(draft.files.rut);
  const isKey = (draft.account ?? cuenta.account)?.account_type === 'bre_b';
  const canContinue = Boolean(draft.name.trim()) && isAccountReady(draft.account) && hasRut && !uploading;

  const fileCard = (kind: CuentaFileKind, label: string, isSaved: boolean) =>
    // What the owner of an account saved is replaced by them, in their profile.
    isSaved && !cuenta.can_edit ? null : (
      <PaymentFileCard
        label={label}
        hint={t('payments:cuentaLink.data.fileHint')}
        uploaded={isSaved || Boolean(draft.files[kind])}
        accept={FILE_TYPES.join(',')}
        acceptedTypes={FILE_TYPES}
        isUploading={uploading !== null}
        isOpeningFile={false}
        onFile={file => onUpload(kind, file)}
      />
    );
  const files = [
    fileCard('rut', t('payments:cuentaLink.data.rut'), cuenta.has_rut),
    isKey ? null : fileCard('bank-certificate', t('payments:cuentaLink.data.certificate'), cuenta.has_bank_certificate),
  ].filter(Boolean);

  return (
    <form
      className='grid gap-5'
      onSubmit={event => {
        event.preventDefault();

        if (canContinue) onNext();
      }}
    >
      <div className='grid gap-2'>
        <h1 className='m-0 break-words text-2xl font-semibold text-primary'>
          {t('payments:cuentaLink.data.title', { name: cuenta.full_name.split(' ')[0] })}
        </h1>
        <p className='m-0'>{t('payments:cuentaLink.data.text')}</p>
      </div>
      <div className='grid gap-1 rounded-md border border-border p-4'>
        <span className='break-words text-sm text-muted-foreground'>{cuenta.concept}</span>
        <strong className='text-xl text-primary'>{formatPrice(cuenta.amount, 'COP')}</strong>
      </div>

      <section className='grid gap-3'>
        <h2 className='m-0 text-base font-semibold'>{t('payments:cuentaLink.data.yours')}</h2>
        <div className='grid gap-1.5'>
          <Label htmlFor='cuenta-name'>{t('payments:cuentaLink.data.name')}</Label>
          <Input
            id='cuenta-name'
            maxLength={255}
            autoComplete='name'
            disabled={!cuenta.can_edit}
            value={draft.name}
            onChange={event => onChange({ name: event.target.value })}
          />
        </div>
        <p className='m-0 text-sm'>
          {t('payments:cuentaLink.data.document', {
            document: [cuenta.document_type, cuenta.document_number].filter(Boolean).join(' '),
          })}
        </p>
      </section>

      <section className='grid gap-3'>
        <h2 className='m-0 text-base font-semibold'>{t('payments:cuentaLink.data.account')}</h2>
        {draft.account ? (
          <>
            <BankAccountFields account={draft.account} onChange={account => onChange({ account })} />
            {cuenta.account ? (
              <>
                <p className='m-0 text-sm text-muted-foreground'>{t('payments:cuentaLink.data.accountHelp')}</p>
                <Button
                  color='primary'
                  variant='text'
                  size='small'
                  type='button'
                  className='justify-self-start'
                  onClick={() => onChange({ account: null })}
                >
                  {t('payments:cuentaLink.data.keepAccount')}
                </Button>
              </>
            ) : null}
          </>
        ) : cuenta.account ? (
          <div className='flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-4'>
            <strong className='min-w-0 break-words text-sm'>{maskedAccount(t, cuenta.account)}</strong>
            {cuenta.can_edit ? (
              <Button
                color='primary'
                variant='outlined'
                size='small'
                type='button'
                onClick={() => onChange({ account: EMPTY_ACCOUNT })}
              >
                {t('payments:cuentaLink.data.changeAccount')}
              </Button>
            ) : null}
          </div>
        ) : null}
        {cuenta.can_edit ? null : (
          <p className='m-0 text-sm text-muted-foreground'>{t('payments:cuentaLink.data.owned')}</p>
        )}
      </section>

      {files.length ? (
        <section className='grid gap-3'>
          <h2 className='m-0 text-base font-semibold'>{t('payments:cuentaLink.data.files')}</h2>
          {files}
        </section>
      ) : null}

      <Button color='primary' variant='solid' type='submit' disabled={!canContinue}>
        {t('payments:cuentaLink.data.next')}
      </Button>
    </form>
  );
}
