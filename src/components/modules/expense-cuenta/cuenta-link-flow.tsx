import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { CuentaAccessStep } from './cuenta-access-step';
import { CuentaDataStep } from './cuenta-data-step';
import { newCuentaDraft, type CuentaDraft } from './cuenta-draft';
import { cuentaErrorCode, LINK_INVALID } from './cuenta-errors';
import { CuentaReviewStep } from './cuenta-review-step';

import { Logotype } from '@components/svg';
import { DansshipAPI, type CuentaFileKind, type CuentaLinkAccess, type CuentaLinkView } from '@core/api';

type Step = 'access' | 'data' | 'review' | 'signed' | 'disagreed' | 'closed';

const MAX_FILE_BYTES = 10 * 1024 * 1024;

const Message = ({ title, text }: { title: string; text: string }) => (
  <div className='grid gap-2' role='status'>
    <h1 className='m-0 text-2xl font-semibold text-primary'>{title}</h1>
    <p className='m-0'>{text}</p>
  </div>
);

/** What a person sees from their link: document, data, cuenta de cobro and signature. */
export function CuentaLinkFlow({ token }: { token: string }) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>(token ? 'access' : 'closed');
  const [access, setAccess] = useState<CuentaLinkAccess>({ token, document_number: '' });
  const [cuenta, setCuenta] = useState<CuentaLinkView | null>(null);
  const [draft, setDraft] = useState<CuentaDraft | null>(null);
  const [uploading, setUploading] = useState<CuentaFileKind | null>(null);
  const [isSending, setIsSending] = useState(false);

  /** Shows an error; a link that stopped working closes the page. */
  const fail = (error: unknown, fallback = 'generic') => {
    const code = cuentaErrorCode(error);

    if (code === LINK_INVALID) setStep('closed');
    else
      toast.error(
        t(`payments:cuentaLink.errors.${code}`, { defaultValue: t(`payments:cuentaLink.errors.${fallback}`) }),
      );
  };

  const change = (values: Partial<CuentaDraft>) => setDraft(current => (current ? { ...current, ...values } : current));

  const upload = async (kind: CuentaFileKind, file: File) => {
    if (file.size > MAX_FILE_BYTES) {
      toast.error(t('payments:cuentaLink.errors.tooLarge'));

      return;
    }

    setUploading(kind);

    try {
      const key = await DansshipAPI.expenseCuentas.uploadFile(access, kind, file);

      setDraft(current => (current ? { ...current, files: { ...current.files, [kind]: { key, file } } } : current));
    } catch (error) {
      fail(error, 'upload');
    } finally {
      setUploading(null);
    }
  };

  const sign = async () => {
    if (!draft?.files.signature) return;

    setIsSending(true);

    const { name, account, files } = draft;
    const result = await DansshipAPI.expenseCuentas.sign({
      ...access,
      full_name: name.trim(),
      bank_account: account
        ? {
            account_type: account.account_type,
            account_number: account.account_number.trim(),
            bank_name: account.account_type === 'bre_b' ? null : (account.bank_name ?? '').trim(),
          }
        : undefined,
      rut_file_key: files.rut?.key,
      bank_certificate_file_key: account?.account_type === 'bre_b' ? undefined : files['bank-certificate']?.key,
      signature_file_key: draft.files.signature.key,
    });

    setIsSending(false);

    if (result.ok) setStep('signed');
    else fail(result.error);
  };

  const disagree = async (reason: string) => {
    const result = await DansshipAPI.expenseCuentas.disagree({ ...access, reason });

    if (result.ok) setStep('disagreed');
    else fail(result.error);
  };

  return (
    <div className='mx-auto grid w-full max-w-xl content-start gap-5'>
      <Logotype className='h-7 w-auto justify-self-start text-primary' />
      {step === 'access' ? (
        <CuentaAccessStep
          onOpen={async document => {
            const next = { token, document_number: document };
            const result = await DansshipAPI.expenseCuentas.open(next);

            if (!result.ok || !result.data) return result.error;

            setAccess(next);
            setCuenta(result.data);
            setDraft(newCuentaDraft(result.data));
            setStep('data');

            return null;
          }}
          onFail={fail}
        />
      ) : null}
      {step === 'data' && cuenta && draft ? (
        <CuentaDataStep
          cuenta={cuenta}
          draft={draft}
          uploading={uploading}
          onChange={change}
          onUpload={(kind, file) => void upload(kind, file)}
          onNext={() => {
            setStep('review');
            window.scrollTo({ top: 0 });
          }}
        />
      ) : null}
      {step === 'review' && cuenta && draft ? (
        <CuentaReviewStep
          cuenta={cuenta}
          draft={draft}
          isUploading={uploading === 'signature'}
          isSending={isSending}
          onUpload={file => void upload('signature', file)}
          onSign={() => void sign()}
          onBack={() => setStep('data')}
          onDisagree={disagree}
        />
      ) : null}
      {step === 'signed' || step === 'disagreed' || step === 'closed' ? (
        <Message title={t(`payments:cuentaLink.${step}.title`)} text={t(`payments:cuentaLink.${step}.text`)} />
      ) : null}
    </div>
  );
}
