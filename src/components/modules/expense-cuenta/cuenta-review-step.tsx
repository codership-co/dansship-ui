import { Button } from 'polpo/components';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { accountTypeLabel } from '../admin-expenses/payee-format';
import { TextPromptDialog } from '../admin-invoicing';
import { PaymentFileCard } from '../profile/payment-document-files';

import { maskedAccount, type CuentaDraft } from './cuenta-draft';

import { PaymentProofContentTypesList, type CuentaLinkView } from '@core/api';

const SIGNATURE_TYPES = [...PaymentProofContentTypesList];

interface CuentaReviewStepProps {
  cuenta: CuentaLinkView;
  draft: CuentaDraft;
  isUploading: boolean;
  isSending: boolean;
  onUpload: (file: File) => void;
  onSign: () => void;
  onBack: () => void;
  onDisagree: (reason: string) => Promise<void>;
}

/** The cuenta de cobro as it will be generated, and the signature. */
export function CuentaReviewStep({
  cuenta,
  draft,
  isUploading,
  isSending,
  onUpload,
  onSign,
  onBack,
  onDisagree,
}: CuentaReviewStepProps) {
  const { t } = useTranslation();
  const [isDisagreeing, setIsDisagreeing] = useState(false);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const signature = draft.files.signature?.file;
  const document = [cuenta.document_type, cuenta.document_number].filter(Boolean).join('. ');
  const account = draft.account
    ? [draft.account.bank_name, accountTypeLabel(t, draft.account.account_type), draft.account.account_number.trim()]
        .filter(Boolean)
        .join(' · ')
    : cuenta.account
      ? maskedAccount(t, cuenta.account)
      : '';

  useEffect(() => {
    if (!signature) return undefined;

    const url = URL.createObjectURL(signature);

    setSignatureUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [signature]);

  return (
    <div className='grid gap-5'>
      <h1 className='m-0 text-2xl font-semibold text-primary'>{t('payments:cuentaLink.review.title')}</h1>
      <article className='grid gap-3 break-words rounded-md border border-border bg-white px-4 py-6 text-center text-sm'>
        <strong>{t('payments:cuentaLink.review.heading')}</strong>
        <p className='m-0'>
          <strong className='text-primary'>{cuenta.company_name}</strong>
          {cuenta.company_nit ? (
            <>
              <br />
              NIT {cuenta.company_nit}
            </>
          ) : null}
        </p>
        <p className='m-0'>{t('payments:cuentaLink.review.date', { date: cuenta.generation_date })}</p>
        <p className='m-0'>
          {t('payments:cuentaLink.review.owes')} <strong>{draft.name.trim()}</strong>
          <br />
          {document}
        </p>
        <p className='m-0'>
          {t('payments:cuentaLink.review.sum')} <strong>{cuenta.amount_clause}</strong>
        </p>
        <p className='m-0'>
          {t('payments:cuentaLink.review.concept')} <strong>{cuenta.concept}</strong>
        </p>
        <p className='m-0'>
          {t('payments:cuentaLink.review.account')} <strong>{account}</strong>
        </p>
        <p className='m-0'>{t('payments:cuentaLink.review.regards')}</p>
        {signature && signatureUrl ? (
          <img
            src={signatureUrl}
            alt={t('payments:cuentaLink.review.signature')}
            className='mx-auto max-h-24 max-w-48 object-contain'
          />
        ) : (
          <span aria-hidden className='mx-auto mt-6 w-48 border-b border-foreground' />
        )}
        <p className='m-0'>
          <strong>{draft.name.trim()}</strong>
          <br />
          {document}
        </p>
      </article>

      <PaymentFileCard
        label={t('payments:cuentaLink.review.signature')}
        hint={t('payments:cuentaLink.review.signatureHint')}
        uploaded={Boolean(signature)}
        accept={SIGNATURE_TYPES.join(',')}
        acceptedTypes={SIGNATURE_TYPES}
        isUploading={isUploading || isSending}
        isOpeningFile={false}
        onFile={onUpload}
      />
      <p className='m-0 text-sm text-muted-foreground'>{t('payments:cuentaLink.review.agreement')}</p>
      <div className='grid gap-2'>
        <Button
          color='primary'
          variant='solid'
          type='button'
          disabled={!signature || isUploading || isSending}
          onClick={onSign}
        >
          {t('payments:cuentaLink.review.sign')}
        </Button>
        <Button color='primary' variant='outlined' type='button' disabled={isSending} onClick={onBack}>
          {t('payments:cuentaLink.review.back')}
        </Button>
        <Button
          color='primary'
          variant='text'
          type='button'
          disabled={isSending}
          onClick={() => setIsDisagreeing(true)}
        >
          {t('payments:cuentaLink.review.disagree')}
        </Button>
      </div>
      {isDisagreeing ? (
        <TextPromptDialog
          title={t('payments:cuentaLink.review.disagree')}
          description={t('payments:cuentaLink.review.disagreeHelp')}
          fields={[{ name: 'reason', label: t('payments:cuentaLink.review.reason') }]}
          confirmLabel={t('payments:cuentaLink.review.send')}
          onClose={() => setIsDisagreeing(false)}
          onConfirm={({ reason }) => onDisagree(reason)}
        />
      ) : null}
    </div>
  );
}
