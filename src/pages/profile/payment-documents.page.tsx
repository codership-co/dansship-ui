import { Button } from 'polpo/components';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';
import { toast } from 'sonner';

import { Section, SectionHeading } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { ConfirmDialog } from '@components/modals';
import { PaymentDocumentFiles, PaymentMonthsList, SocialSecurityRequests } from '@components/modules/profile';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
} from '@components/ui';
import { FEATURE_FLAG, SecurityGuard, useAuth } from '@contexts';
import {
  DANSSHIP_ERROR_CODE,
  DansshipAPI,
  DansshipAPIError,
  type BankAccountType,
  type PaymentMonthSummary,
  type SocialSecurityPeriodStatus,
  type PaymentProfileFileKind,
} from '@core/api';
import { PageURLS } from '@core/constants';
import { useCallablePromise, usePromise } from '@hooks';

function openUrl(url: string | undefined) {
  if (!url) return;

  window.open(url, '_blank', 'noopener,noreferrer');
}

function generationErrorMessage(code: string | undefined, hasCuts: boolean, t: (key: string) => string) {
  if (code === DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_NO_NEW_CLASSES) {
    return t('profile:paymentDocuments.noNewClasses');
  }

  if (code === DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_MONTH_NOT_CLOSED) {
    return t(
      hasCuts ? 'profile:paymentDocuments.generateCutNotOpen' : 'profile:paymentDocuments.generateMonthNotClosed',
    );
  }

  if (code === DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_PREVIOUS_CUT_NOT_CONFIRMED) {
    return t('profile:paymentDocuments.generatePreviousCut');
  }

  if (code === DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_NO_PENDING_EXTRAS) {
    return t('profile:paymentDocuments.noPendingExtras');
  }

  return t('profile:paymentDocuments.generateFailed');
}

function PaymentDocumentsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  // Who is paid outside payroll only manages their data: they sign each cuenta de cobro from its link.
  const isInPayroll = user?.cuentaDeCobroEnabled === true;
  const canOpenPaymentDocuments = isInPayroll || user?.isPayee === true;
  const { response, isLoading, error, reFetch } = usePromise(
    () => DansshipAPI.instructorPayments.listPaymentDocuments(),
    canOpenPaymentDocuments,
  );
  const list = response?.data;
  const profile = list?.profile;
  const hasError = Boolean(error) || Boolean(response && !response.ok);

  const [bankName, setBankName] = useState('');
  const [accountType, setAccountType] = useState<BankAccountType | ''>('');
  const [accountNumber, setAccountNumber] = useState('');
  const [bankInitialized, setBankInitialized] = useState(false);

  useEffect(() => {
    if (!profile || bankInitialized) return;

    setBankName(profile.bank_name ?? '');
    setAccountType((profile.account_type as BankAccountType | null) ?? '');
    setAccountNumber(profile.account_number ?? '');
    setBankInitialized(true);
  }, [profile, bankInitialized]);

  const { call: uploadAndSave, isLoading: isUploading } = useCallablePromise(
    async (kind: PaymentProfileFileKind, file: File) => {
      const fileKey = await DansshipAPI.instructorPayments.uploadPaymentDocument(kind, file);
      const field =
        kind === 'rut' ? 'rut_file_key' : kind === 'signature' ? 'signature_file_key' : 'bank_certificate_file_key';

      return DansshipAPI.instructorPayments.updatePaymentProfile({
        [field]: fileKey,
      });
    },
  );
  const isBreB = accountType === 'bre_b';
  const { call: saveBankFields, isLoading: isSavingBank } = useCallablePromise(() =>
    DansshipAPI.instructorPayments.updatePaymentProfile({
      bank_name: accountType === 'bre_b' ? '' : bankName,
      account_type: accountType || null,
      account_number: accountNumber,
    }),
  );
  const { call: generateDocument, isLoading: isGenerating } = useCallablePromise((year: number, month: number) =>
    DansshipAPI.instructorPayments.generatePaymentDocument({ year, month }),
  );
  const { call: getFileViewUrl, isLoading: isOpeningFile } = useCallablePromise((kind: PaymentProfileFileKind) =>
    DansshipAPI.instructorPayments.getFileViewUrl(kind),
  );
  const { call: uploadProof, isLoading: isUploadingProof } = useCallablePromise(
    (month: SocialSecurityPeriodStatus, file: File) =>
      DansshipAPI.instructorPayments.uploadSocialSecurityProof(month.year, month.month, file),
  );
  const { call: getProofViewUrl, isLoading: isOpeningProof } = useCallablePromise((month: SocialSecurityPeriodStatus) =>
    DansshipAPI.instructorPayments.getSocialSecurityProofViewUrl(month.year, month.month),
  );
  const { call: getDocumentViewUrl, isLoading: isOpeningDocument } = useCallablePromise((documentId: string) =>
    DansshipAPI.instructorPayments.getDocumentViewUrl(documentId),
  );
  const { call: confirmDocument, isLoading: isConfirming } = useCallablePromise((documentId: string) =>
    DansshipAPI.instructorPayments.confirmPaymentDocument(documentId),
  );
  const { call: disputeDocument, isLoading: isDisputing } = useCallablePromise((documentId: string, reason: string) =>
    DansshipAPI.instructorPayments.disputePaymentDocument(documentId, reason),
  );

  const [confirmTargetId, setConfirmTargetId] = useState<string | null>(null);
  const [disputeTargetId, setDisputeTargetId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeConfirmOpen, setDisputeConfirmOpen] = useState(false);

  const handleUpload = async (kind: PaymentProfileFileKind, file: File | null) => {
    if (!file) return;

    try {
      const { ok } = await uploadAndSave(kind, file);

      if (!ok) {
        toast.error(t('profile:paymentDocuments.uploadFailed'));

        return;
      }

      toast.success(t('profile:paymentDocuments.uploadSuccess'));
      void reFetch();
    } catch {
      toast.error(t('profile:paymentDocuments.uploadFailed'));
    }
  };

  const handleSaveBank = async () => {
    try {
      const { ok } = await saveBankFields();

      if (!ok) {
        toast.error(t('profile:paymentDocuments.bankSaveFailed'));

        return;
      }

      toast.success(t('profile:paymentDocuments.bankSaveSuccess'));
      void reFetch();
    } catch {
      toast.error(t('profile:paymentDocuments.bankSaveFailed'));
    }
  };

  const handleGenerateFailure = (failure: unknown, month: PaymentMonthSummary) => {
    const code = failure instanceof DansshipAPIError ? failure.body.error_code : undefined;
    const hasCuts = month.cuts.length > 0;

    toast.error(generationErrorMessage(code, hasCuts, t));

    // With cuts the row says what is pending, so a rejection means the list is out of date.
    if (hasCuts) void reFetch();
  };

  const handleGenerate = async (month: PaymentMonthSummary) => {
    try {
      const result = await generateDocument(month.year, month.month);

      if (!result.ok) {
        handleGenerateFailure(result.error, month);

        return;
      }

      toast.success(t('profile:paymentDocuments.generateSuccess'));
      void reFetch();
    } catch (error) {
      handleGenerateFailure(error, month);
    }
  };

  const handleOpenFile = async (kind: PaymentProfileFileKind) => {
    const { ok, data } = await getFileViewUrl(kind);

    if (!ok || !data?.view_url) {
      toast.error(t('profile:paymentDocuments.viewFailed'));

      return;
    }

    openUrl(data.view_url);
  };

  const handleUploadProof = async (month: SocialSecurityPeriodStatus, file: File) => {
    try {
      const { ok, error: uploadError } = await uploadProof(month, file);

      if (!ok) {
        const code = uploadError instanceof DansshipAPIError ? uploadError.body.error_code : undefined;

        if (code === DANSSHIP_ERROR_CODE.SOCIAL_SECURITY_PROOF_NOT_REQUESTED) {
          toast.error(t('profile:paymentDocuments.socialSecurityNotRequested'));
          void reFetch();

          return;
        }

        toast.error(t('profile:paymentDocuments.uploadFailed'));

        return;
      }

      toast.success(t('profile:paymentDocuments.uploadSuccess'));
      void reFetch();
    } catch {
      toast.error(t('profile:paymentDocuments.uploadFailed'));
    }
  };

  const handleOpenProof = async (month: SocialSecurityPeriodStatus) => {
    const { ok, data } = await getProofViewUrl(month);

    if (!ok || !data?.view_url) {
      toast.error(t('profile:paymentDocuments.viewFailed'));

      return;
    }

    openUrl(data.view_url);
  };

  const handleOpenDocument = async (documentId: string) => {
    const { ok, data } = await getDocumentViewUrl(documentId);

    if (!ok || !data?.view_url) {
      toast.error(t('profile:paymentDocuments.viewFailed'));

      return;
    }

    openUrl(data.view_url);
  };

  const handleConfirm = async () => {
    if (!confirmTargetId) return;

    try {
      const { ok } = await confirmDocument(confirmTargetId);

      if (!ok) {
        toast.error(t('profile:paymentDocuments.confirmFailed'));

        return;
      }

      toast.success(t('profile:paymentDocuments.confirmSuccess'));
      setConfirmTargetId(null);
      void reFetch();
    } catch {
      toast.error(t('profile:paymentDocuments.confirmFailed'));
    }
  };

  const closeDispute = () => {
    setDisputeTargetId(null);
    setDisputeReason('');
  };

  const handleDispute = async () => {
    if (!disputeTargetId || !disputeReason.trim()) return;

    try {
      const { ok } = await disputeDocument(disputeTargetId, disputeReason.trim());

      if (!ok) {
        toast.error(t('profile:paymentDocuments.disputeFailed'));

        return;
      }

      toast.success(t('profile:paymentDocuments.disputeSuccess'));
      setDisputeConfirmOpen(false);
      setDisputeTargetId(null);
      setDisputeReason('');
      void reFetch();
    } catch {
      toast.error(t('profile:paymentDocuments.disputeFailed'));
    }
  };

  if (!user) {
    return (
      <Section navbarPadding>
        <div className='grid place-content-center py-12'>
          <SpinnerLoader message={t('profile:paymentDocuments.loading')} />
        </div>
      </Section>
    );
  }

  if (!canOpenPaymentDocuments) {
    return <Navigate to={PageURLS.profile.root} replace />;
  }

  return (
    <Section navbarPadding className='grid gap-8 pb-8'>
      <SectionHeading
        title={t('profile:paymentDocuments.title')}
        subtitle={t(`profile:paymentDocuments.${isInPayroll ? 'subtitle' : 'payeeSubtitle'}`)}
      />

      {isLoading && !list ? (
        <div className='grid place-content-center py-12'>
          <SpinnerLoader message={t('profile:paymentDocuments.loading')} />
        </div>
      ) : hasError ? (
        <p className='py-8 text-center text-sm text-muted-foreground'>{t('profile:paymentDocuments.loadFailed')}</p>
      ) : (
        <>
          <section className='grid gap-4 rounded-md border bg-white/50 p-5'>
            <h3 className='text-base font-bold'>{t('profile:paymentDocuments.documentsTitle')}</h3>

            {profile ? (
              <PaymentDocumentFiles
                profile={profile}
                hasSignature={isInPayroll}
                isUploading={isUploading}
                isOpeningFile={isOpeningFile}
                onUpload={(kind, file) => void handleUpload(kind, file)}
                onView={kind => void handleOpenFile(kind)}
              />
            ) : null}

            <form
              className='grid gap-3.5 border-t border-border pt-4'
              onSubmit={event => {
                event.preventDefault();
                void handleSaveBank();
              }}
            >
              <h4 className='text-sm font-semibold'>{t('profile:paymentDocuments.bankFieldsTitle')}</h4>
              <div className={isBreB ? 'grid gap-4 sm:grid-cols-2' : 'grid gap-4 sm:grid-cols-3'}>
                <div className='grid gap-1.5'>
                  <Label htmlFor='account-type'>{t('profile:paymentDocuments.accountType')}</Label>
                  <select
                    id='account-type'
                    className='flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm'
                    value={accountType}
                    onChange={event => setAccountType(event.target.value as BankAccountType | '')}
                    required
                  >
                    <option value=''>{t('profile:paymentDocuments.accountTypePlaceholder')}</option>
                    <option value='savings'>{t('profile:paymentDocuments.accountTypeSavings')}</option>
                    <option value='checking'>{t('profile:paymentDocuments.accountTypeChecking')}</option>
                    <option value='bre_b'>{t('profile:paymentDocuments.accountTypeBreB')}</option>
                  </select>
                </div>
                {isBreB ? null : (
                  <div className='grid gap-1.5'>
                    <Label htmlFor='bank-name'>{t('profile:paymentDocuments.bankName')}</Label>
                    <Input
                      id='bank-name'
                      value={bankName}
                      onChange={event => setBankName(event.target.value)}
                      required
                    />
                  </div>
                )}
                <div className='grid gap-1.5'>
                  <Label htmlFor='account-number'>
                    {t(isBreB ? 'profile:paymentDocuments.llave' : 'profile:paymentDocuments.accountNumber')}
                  </Label>
                  <Input
                    id='account-number'
                    value={accountNumber}
                    onChange={event => setAccountNumber(event.target.value)}
                    required
                  />
                </div>
              </div>
              <div className='flex justify-end'>
                <Button color='primary' variant='solid' type='submit' disabled={isSavingBank}>
                  {t('profile:paymentDocuments.saveBank')}
                </Button>
              </div>
            </form>
          </section>

          <SocialSecurityRequests
            requests={list?.social_security_requests ?? []}
            isUploading={isUploadingProof}
            isOpeningFile={isOpeningProof}
            onUpload={(request, file) => void handleUploadProof(request, file)}
            onView={request => void handleOpenProof(request)}
          />

          {isInPayroll ? (
            <section className='grid min-w-0 gap-4'>
              <h3 className='text-lg font-semibold'>{t('profile:paymentDocuments.cuentasTitle')}</h3>
              {!list?.months.length ? (
                <p className='py-8 text-center text-sm text-muted-foreground'>
                  {t('profile:paymentDocuments.emptyMonths')}
                </p>
              ) : (
                <PaymentMonthsList
                  months={list.months}
                  isGenerating={isGenerating}
                  isConfirming={isConfirming}
                  isOpeningDocument={isOpeningDocument}
                  onGenerate={month => void handleGenerate(month)}
                  onConfirm={setConfirmTargetId}
                  onDispute={documentId => {
                    setDisputeTargetId(documentId);
                    setDisputeReason('');
                  }}
                  onDownload={documentId => void handleOpenDocument(documentId)}
                />
              )}
            </section>
          ) : null}
        </>
      )}

      <Dialog open={Boolean(disputeTargetId)} onOpenChange={open => (open ? undefined : closeDispute())}>
        <DialogContent className='max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle>{t('profile:paymentDocuments.disputeTitle')}</DialogTitle>
            <DialogDescription>{t('profile:paymentDocuments.disputeHint')}</DialogDescription>
          </DialogHeader>
          <div className='grid gap-1.5'>
            <Label htmlFor='dispute-reason'>{t('profile:paymentDocuments.disputeReason')}</Label>
            <Textarea
              id='dispute-reason'
              value={disputeReason}
              onChange={event => setDisputeReason(event.target.value)}
              placeholder={t('profile:paymentDocuments.disputeReasonPlaceholder')}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button color='primary' variant='outlined' type='button' onClick={closeDispute}>
              {t('common:cancel')}
            </Button>
            <Button
              color='primary'
              variant='solid'
              type='button'
              disabled={!disputeReason.trim()}
              onClick={() => setDisputeConfirmOpen(true)}
            >
              {t('profile:paymentDocuments.disputeContinue')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmTargetId)}
        onOpenChange={open => {
          if (!open) setConfirmTargetId(null);
        }}
        onConfirm={() => void handleConfirm()}
        title={t('profile:paymentDocuments.confirmTitle')}
        description={t('profile:paymentDocuments.confirmDescription')}
        confirmLabel={t('profile:paymentDocuments.confirm')}
        cancelLabel={t('common:cancel')}
        isLoading={isConfirming}
      />
      <ConfirmDialog
        open={disputeConfirmOpen}
        onOpenChange={setDisputeConfirmOpen}
        onConfirm={() => void handleDispute()}
        title={t('profile:paymentDocuments.disputeConfirmTitle')}
        description={t('profile:paymentDocuments.disputeConfirmDescription')}
        confirmLabel={t('profile:paymentDocuments.disputeConfirmLabel')}
        cancelLabel={t('common:cancel')}
        confirmVariant='destructive'
        isLoading={isDisputing}
        elevated
      />
    </Section>
  );
}

export const SecurePaymentDocumentsPage = SecurityGuard(PaymentDocumentsPage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
