import { Button } from 'polpo/components';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { TextPromptDialog } from '../admin-invoicing';
import { PaymentFileCard } from '../profile/payment-document-files';

import { CuentaSheet } from './cuenta-sheet';

import { PaymentProofContentTypesList, type CuentaLinkView } from '@core/api';

import type { CuentaDraft } from './cuenta-draft';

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

  useEffect(() => {
    if (!signature) return undefined;

    const url = URL.createObjectURL(signature);

    setSignatureUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [signature]);

  return (
    <div className='grid gap-5'>
      <h1 className='m-0 text-2xl font-semibold text-primary'>{t('payments:cuentaLink.review.title')}</h1>
      <CuentaSheet cuenta={cuenta} draft={draft} signatureUrl={signature ? signatureUrl : null} />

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
