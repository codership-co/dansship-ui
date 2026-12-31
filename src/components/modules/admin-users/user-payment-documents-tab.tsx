import { format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { SocialSecurityPeriodsSection } from './social-security-periods-section';

import { OptionalFileUpload } from '@components/forms';
import { SpinnerLoader } from '@components/loaders';
import { ConfirmDialog } from '@components/modals';
import { Label, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Textarea } from '@components/ui';
import {
  DANSSHIP_ERROR_CODE,
  DansshipAPI,
  DansshipAPIError,
  PaymentDocumentContentTypes,
  type PaymentDocument,
  type PaymentDocumentKind,
} from '@core/api';
import { PageURLS } from '@core/constants';
import { documentCut, formatPrice, partialFixedCoverage } from '@helpers';
import { useCallablePromise, useDateLocale, usePromise } from '@hooks';

function openUrl(url: string | undefined) {
  if (!url) return;

  window.open(url, '_blank', 'noopener,noreferrer');
}

const VOIDABLE_STATUSES = new Set(['issued', 'confirmed', 'disputed']);

function isDocumentNotConfirmed(error: unknown) {
  return (
    error instanceof DansshipAPIError &&
    error.body.error_code === DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_DOCUMENT_NOT_CONFIRMED
  );
}

export function UserPaymentDocumentsTab({
  userId,
  canVoid,
  canProcess = false,
  canManagePayRate = false,
}: {
  userId: string;
  canVoid: boolean;
  canProcess?: boolean;
  canManagePayRate?: boolean;
}) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const { response, isLoading, reFetch } = usePromise(
    () => DansshipAPI.instructorPaymentsAdmin.getUserPaymentDocuments(userId),
    !!userId,
    [userId],
  );
  const data = response?.data;
  const profile = data?.profile;
  const documents = data?.documents ?? [];

  const { call: getFileViewUrl, isLoading: isOpeningFile } = useCallablePromise((kind: PaymentDocumentKind) =>
    DansshipAPI.instructorPaymentsAdmin.getFileViewUrl(userId, kind),
  );
  const { call: getDocumentViewUrl, isLoading: isOpeningDocument } = useCallablePromise((documentId: string) =>
    DansshipAPI.instructorPaymentsAdmin.getDocumentViewUrl(userId, documentId),
  );
  const { call: getReceiptViewUrl, isLoading: isOpeningReceipt } = useCallablePromise((documentId: string) =>
    DansshipAPI.instructorPaymentsAdmin.getReceiptViewUrl(userId, documentId),
  );
  const { call: voidDocument, isLoading: isVoiding } = useCallablePromise((documentId: string, reason: string) =>
    DansshipAPI.instructorPaymentsAdmin.voidDocument(userId, documentId, reason),
  );
  const { call: payDocument, isLoading: isPaying } = useCallablePromise(
    async (documentId: string, file: File | null) => {
      // A cuenta that nets to 0 has nothing to prove: the server accepts it without a receipt.
      const fileKey = file ? await DansshipAPI.instructorPaymentsAdmin.uploadReceipt(userId, documentId, file) : '';

      return DansshipAPI.instructorPaymentsAdmin.payDocument(userId, documentId, fileKey);
    },
  );

  const [voidTarget, setVoidTarget] = useState<PaymentDocument | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<PaymentDocument | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const handleOpenFile = async (kind: PaymentDocumentKind) => {
    const { ok, data: view } = await getFileViewUrl(kind);

    if (!ok || !view?.view_url) {
      toast.error(t('admin:users.details.paymentDocuments.viewFailed'));

      return;
    }

    openUrl(view.view_url);
  };

  const handleOpenDocument = async (documentId: string) => {
    const { ok, data: view } = await getDocumentViewUrl(documentId);

    if (!ok || !view?.view_url) {
      toast.error(t('admin:users.details.paymentDocuments.viewFailed'));

      return;
    }

    openUrl(view.view_url);
  };

  const handleOpenReceipt = async (documentId: string) => {
    const { ok, data: view } = await getReceiptViewUrl(documentId);

    if (!ok || !view?.view_url) {
      toast.error(t('admin:users.details.paymentDocuments.viewFailed'));

      return;
    }

    openUrl(view.view_url);
  };

  const handleConfirmVoid = async () => {
    if (!voidTarget || !voidReason.trim()) return;

    const { ok } = await voidDocument(voidTarget.id, voidReason.trim());

    if (!ok) {
      toast.error(t('admin:users.details.paymentDocuments.voidFailed'));

      return;
    }

    toast.success(t('admin:users.details.paymentDocuments.voidSuccess'));
    setConfirmOpen(false);
    setVoidTarget(null);
    setVoidReason('');
    void reFetch();
  };

  const handlePayFailure = (error: unknown) => {
    if (isDocumentNotConfirmed(error)) {
      toast.error(t('admin:users.details.paymentDocuments.payNotConfirmed'));
      setPayTarget(null);
      setReceiptFile(null);
      void reFetch();

      return;
    }

    toast.error(t('admin:users.details.paymentDocuments.payFailed'));
  };

  const targetHint = (key: 'payHint' | 'voidHint', target: PaymentDocument) => {
    const cut = documentCut(target);

    return t(`admin:users.details.paymentDocuments.${key}${cut ? 'Cut' : ''}`, {
      ...cut,
      month: t(`admin:users.details.paymentDocuments.months.${target.period_month}`),
      year: target.period_year,
    });
  };

  const payTargetNetsZero = payTarget !== null && payTarget.total_amount === 0;

  const handlePay = async () => {
    if (!payTarget || (!receiptFile && !payTargetNetsZero)) return;

    try {
      const { ok, error } = await payDocument(payTarget.id, receiptFile);

      if (!ok) {
        handlePayFailure(error);

        return;
      }

      toast.success(t('admin:users.details.paymentDocuments.paySuccess'));
      setPayTarget(null);
      setReceiptFile(null);
      void reFetch();
    } catch (error) {
      handlePayFailure(error);
    }
  };

  if (isLoading && !data) {
    return (
      <div className='grid place-content-center py-12'>
        <SpinnerLoader message={t('admin:users.details.loading')} />
      </div>
    );
  }

  const accountTypeLabel =
    profile?.account_type === 'checking'
      ? t('admin:users.details.paymentDocuments.accountTypeChecking')
      : profile?.account_type === 'savings'
        ? t('admin:users.details.paymentDocuments.accountTypeSavings')
        : profile?.account_type === 'bre_b'
          ? t('admin:users.details.paymentDocuments.accountTypeBreB')
          : (profile?.account_type ?? '—');

  return (
    <section className='grid grid-cols-1 gap-6'>
      {canManagePayRate ? (
        <div className='grid gap-2 rounded-md border bg-white/50 p-4 text-sm'>
          <p>{t('admin:users.details.paymentDocuments.fixedRatePointer')}</p>
          <Link className='font-semibold text-primary' to={PageURLS.admin.payroll}>
            {t('admin:users.details.paymentDocuments.fixedRateLink')}
          </Link>
        </div>
      ) : null}

      <div className='grid grid-cols-1 gap-4 rounded-md border bg-white/50 p-4'>
        <h3 className='text-sm font-semibold'>{t('admin:users.details.paymentDocuments.filesTitle')}</h3>
        <div className='flex flex-wrap gap-2 [&_button]:whitespace-normal'>
          <Button
            color='primary'
            variant='outlined'
            type='button'
            disabled={!profile?.has_rut || isOpeningFile}
            onClick={() => void handleOpenFile('rut')}
          >
            {t('admin:users.details.paymentDocuments.viewRut')}
          </Button>
          <Button
            color='primary'
            variant='outlined'
            type='button'
            disabled={!profile?.has_bank_certificate || isOpeningFile}
            onClick={() => void handleOpenFile('bank-certificate')}
          >
            {t('admin:users.details.paymentDocuments.viewBankCertificate')}
          </Button>
          <Button
            color='primary'
            variant='outlined'
            type='button'
            disabled={!profile?.has_signature || isOpeningFile}
            onClick={() => void handleOpenFile('signature')}
          >
            {t('admin:users.details.paymentDocuments.viewSignature')}
          </Button>
          {profile?.has_social_security ? (
            <Button
              color='primary'
              variant='outlined'
              type='button'
              disabled={isOpeningFile}
              onClick={() => void handleOpenFile('social-security')}
            >
              {t('admin:users.details.paymentDocuments.viewSocialSecurity')}
            </Button>
          ) : null}
        </div>
        <dl
          className={
            profile?.account_type === 'bre_b'
              ? 'grid gap-2 text-sm sm:grid-cols-2'
              : 'grid gap-2 text-sm sm:grid-cols-3'
          }
        >
          {profile?.account_type === 'bre_b' ? null : (
            <div>
              <dt className='text-muted-foreground'>{t('admin:users.details.paymentDocuments.bankName')}</dt>
              <dd>{profile?.bank_name || '—'}</dd>
            </div>
          )}
          <div>
            <dt className='text-muted-foreground'>{t('admin:users.details.paymentDocuments.accountType')}</dt>
            <dd>{accountTypeLabel}</dd>
          </div>
          <div>
            <dt className='text-muted-foreground'>
              {t(
                profile?.account_type === 'bre_b'
                  ? 'admin:users.details.paymentDocuments.llave'
                  : 'admin:users.details.paymentDocuments.accountNumber',
              )}
            </dt>
            <dd>{profile?.account_number || '—'}</dd>
          </div>
        </dl>
      </div>

      <SocialSecurityPeriodsSection
        userId={userId}
        periods={data?.social_security_periods ?? []}
        canManage={canManagePayRate}
        onChanged={() => void reFetch()}
      />

      {voidTarget ? (
        <div className='grid gap-3 rounded-md border border-alert/30 bg-white/50 p-4'>
          <h3 className='text-sm font-semibold'>{t('admin:users.details.paymentDocuments.voidTitle')}</h3>
          <p className='text-sm text-muted-foreground'>{targetHint('voidHint', voidTarget)}</p>
          <div className='grid gap-1.5'>
            <Label htmlFor='void-reason'>{t('admin:users.details.paymentDocuments.voidReason')}</Label>
            <Textarea
              id='void-reason'
              value={voidReason}
              onChange={event => setVoidReason(event.target.value)}
              placeholder={t('admin:users.details.paymentDocuments.voidReasonPlaceholder')}
              rows={3}
            />
          </div>
          <div className='flex justify-end gap-2'>
            <Button
              color='primary'
              variant='outlined'
              type='button'
              onClick={() => {
                setVoidTarget(null);
                setVoidReason('');
              }}
            >
              {t('common:cancel')}
            </Button>
            <Button
              color='alert'
              variant='solid'
              type='button'
              disabled={!voidReason.trim()}
              onClick={() => setConfirmOpen(true)}
            >
              {t('admin:users.details.paymentDocuments.voidContinue')}
            </Button>
          </div>
        </div>
      ) : null}

      {payTarget ? (
        <div className='grid gap-3 rounded-md border bg-white/50 p-4'>
          <h3 className='text-sm font-semibold'>{t('admin:users.details.paymentDocuments.payTitle')}</h3>
          <p className='text-sm text-muted-foreground'>{targetHint('payHint', payTarget)}</p>
          {payTargetNetsZero ? (
            <p className='text-sm text-muted-foreground'>
              {t('admin:users.details.paymentDocuments.receiptNotRequired')}
            </p>
          ) : (
            <OptionalFileUpload
              label={t('admin:users.details.paymentDocuments.receipt')}
              helperText={t('admin:users.details.paymentDocuments.receiptHint')}
              acceptedTypes={PaymentDocumentContentTypes}
              isUploading={isPaying}
              onChange={file => setReceiptFile(file)}
            />
          )}
          <div className='flex justify-end gap-2'>
            <Button
              color='primary'
              variant='outlined'
              type='button'
              onClick={() => {
                setPayTarget(null);
                setReceiptFile(null);
              }}
            >
              {t('common:cancel')}
            </Button>
            <Button
              color='primary'
              variant='solid'
              type='button'
              disabled={(!receiptFile && !payTargetNetsZero) || isPaying}
              onClick={() => void handlePay()}
            >
              {t('admin:users.details.paymentDocuments.pay')}
            </Button>
          </div>
        </div>
      ) : null}

      {!documents.length ? (
        <p className='py-8 text-center text-sm text-muted-foreground'>
          {t('admin:users.details.paymentDocuments.empty')}
        </p>
      ) : (
        <div className='rounded-md border bg-white/50 overflow-x-auto'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('admin:users.details.paymentDocuments.columns.period')}</TableHead>
                <TableHead>{t('admin:users.details.paymentDocuments.columns.status')}</TableHead>
                <TableHead>{t('admin:users.details.paymentDocuments.columns.total')}</TableHead>
                <TableHead>{t('admin:users.details.paymentDocuments.columns.issuedAt')}</TableHead>
                <TableHead>{t('admin:users.details.paymentDocuments.columns.void')}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {documents.map(document => {
                const isPayable = document.id === data?.payable_document_id;
                const canVoidThis = canVoid && VOIDABLE_STATUSES.has(document.status);
                const canPayThis = canProcess && document.status === 'confirmed';
                const coverage = partialFixedCoverage(document);
                const cut = documentCut(document);
                // The proration line below already gives the days when they are the cut's.
                const repeatsDays =
                  cut !== null && coverage?.startDay === cut.startDay && coverage.endDay === cut.endDay;

                return (
                  <TableRow key={document.id} className={isPayable ? 'bg-primary/5' : undefined}>
                    <TableCell>
                      {t(`admin:users.details.paymentDocuments.months.${document.period_month}`)} {document.period_year}
                      {cut ? (
                        <p className='mt-1 text-xs text-muted-foreground'>
                          {repeatsDays
                            ? t('admin:payroll.cuts.name', { number: cut.number })
                            : t('admin:payroll.cuts.label', { ...cut })}
                        </p>
                      ) : null}
                      {document.payment_type === 'mixed' || document.payment_type === 'extras_only' ? (
                        <p className='mt-1 text-xs text-muted-foreground'>
                          {t(`admin:users.details.paymentDocuments.paymentTypes.${document.payment_type}`)}
                        </p>
                      ) : null}
                      {coverage ? (
                        <p className='mt-1 text-xs text-muted-foreground'>
                          {t('admin:users.details.paymentDocuments.prorationLine', {
                            startDay: coverage.startDay,
                            endDay: coverage.endDay,
                            month: t(`admin:users.details.paymentDocuments.months.${coverage.month}`).toLocaleLowerCase(
                              'es-CO',
                            ),
                            year: coverage.year,
                            daysCovered: coverage.daysCovered,
                            daysInMonth: coverage.daysInMonth,
                          })}
                        </p>
                      ) : null}
                      {isPayable ? (
                        <span className='ml-2 text-xs font-medium text-primary'>
                          {t('admin:users.details.paymentDocuments.payable')}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {t(`admin:users.details.paymentDocuments.status.${document.status}`, {
                        defaultValue: document.status,
                      })}
                      {document.dispute_reason ? (
                        <p className='mt-1 max-w-xs min-w-48 text-xs break-words whitespace-normal text-muted-foreground'>
                          {document.dispute_reason}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell>{formatPrice(document.total_amount, 'COP')}</TableCell>
                    <TableCell>{format(parseISO(document.issued_at), 'MMM d, yyyy HH:mm', { locale })}</TableCell>
                    <TableCell>
                      {document.void_reason ? (
                        <p className='max-w-xs min-w-48 break-words whitespace-normal'>
                          {document.voided_at
                            ? `${format(parseISO(document.voided_at), 'MMM d, yyyy', { locale })} · ${document.void_reason}`
                            : document.void_reason}
                        </p>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>
                      <div className='flex justify-end gap-2'>
                        <Button
                          color='primary'
                          variant='outlined'
                          size='small'
                          type='button'
                          disabled={isOpeningDocument}
                          onClick={() => void handleOpenDocument(document.id)}
                        >
                          {t('admin:users.details.paymentDocuments.download')}
                        </Button>
                        {document.payment_receipt_file_key ? (
                          <Button
                            color='primary'
                            variant='outlined'
                            size='small'
                            type='button'
                            disabled={isOpeningReceipt}
                            onClick={() => void handleOpenReceipt(document.id)}
                          >
                            {t('admin:users.details.paymentDocuments.viewReceipt')}
                          </Button>
                        ) : null}
                        {canPayThis ? (
                          <Button
                            color='primary'
                            variant='solid'
                            size='small'
                            type='button'
                            onClick={() => setPayTarget(document)}
                          >
                            {t('admin:users.details.paymentDocuments.pay')}
                          </Button>
                        ) : null}
                        {canVoidThis ? (
                          <Button
                            color='alert'
                            variant='solid'
                            size='small'
                            type='button'
                            onClick={() => setVoidTarget(document)}
                          >
                            {t('admin:users.details.paymentDocuments.void')}
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onConfirm={() => void handleConfirmVoid()}
        title={t('admin:users.details.paymentDocuments.voidConfirmTitle')}
        description={t('admin:users.details.paymentDocuments.voidConfirmDescription')}
        confirmLabel={t('admin:users.details.paymentDocuments.void')}
        cancelLabel={t('common:cancel')}
        confirmVariant='destructive'
        isLoading={isVoiding}
      />
    </section>
  );
}
