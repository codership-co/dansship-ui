import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import {
  cancellationText,
  coveredAmount,
  formatDayTitle,
  formatShortDay,
  openPayment,
  paymentOfPhase,
  paymentState,
  spaceTitle,
} from '../studio-rental/rental-view';

import { isFinalError, isUnknownResult, rentalAdminErrorText } from './rental-admin-errors';
import { Field, RentalDialog } from './rental-form';

import { Textarea } from '@components/ui';
import { useOrPermissions } from '@contexts';
import { type AdminRental, DansshipAPI, type RentalBookingPayment } from '@core/api';
import { PageURLS } from '@core/constants';
import { AdminPermissions } from '@core/permissions';
import { formatColombiaTimeRange, formatPrice, toColombiaDateKey } from '@helpers';
import { useCallablePromise, useDateLocale } from '@hooks';

const MIN_REASON_LENGTH = 3;
const MAX_REASON_LENGTH = 500;

interface RentalDetailDialogProps {
  rental: AdminRental;
  onClose: () => void;
  onEdit: () => void;
  onCash: () => void;
  onCancel: () => void;
}

/** What was rented, who and what is paid, with what the admin can do about it. */
export function RentalDetailDialog({ rental, onClose, onEdit, onCash, onCancel }: RentalDetailDialogProps) {
  const { t, i18n } = useTranslation();
  const locale = useDateLocale();
  const navigate = useNavigate();
  const canReviewPayments = useOrPermissions(AdminPermissions.payments);
  const isCancelled = rental.stage === 'cancelled';
  const isInReview = rental.stage === 'payment_review';
  const money = (amount: string | number) => formatPrice(Number(amount), rental.currency);
  const amountAndState = (payment: RentalBookingPayment) =>
    `${money(coveredAmount(payment))} · ${t(`studioRental:detail.paymentState.${paymentState(payment)}`)}`;
  const deposit = paymentOfPhase(rental, 'deposit');
  const balance = paymentOfPhase(rental, 'balance');
  const full = paymentOfPhase(rental, 'full');
  const lastPaid = [balance, deposit, full].find(payment => payment && paymentState(payment) === 'paid');

  const lines = [
    { label: t('studioRental:admin.detail.space'), value: spaceTitle(rental.space, t, i18n.language) },
    ...rental.dates.map((date, index) => ({
      label:
        rental.dates.length > 1
          ? t('studioRental:admin.detail.dateNumber', { number: index + 1 })
          : t('studioRental:admin.detail.date'),
      value: `${formatDayTitle(toColombiaDateKey(date.start_time), locale)}, ${formatColombiaTimeRange(date.start_time, date.end_time)}`,
    })),
    { label: t('studioRental:admin.detail.person'), value: rental.person.full_name },
    ...(rental.person.email ? [{ label: t('studioRental:admin.detail.email'), value: rental.person.email }] : []),
    { label: t('studioRental:admin.detail.status'), value: t(`studioRental:admin.stages.${rental.stage}`) },
    { label: t('studioRental:detail.total'), value: money(rental.total_price) },
    ...(full ? [{ label: t('studioRental:detail.payment'), value: amountAndState(full) }] : []),
    ...(deposit ? [{ label: t('studioRental:detail.deposit'), value: amountAndState(deposit) }] : []),
    ...(rental.payment_option === 'fifty_fifty' && !isCancelled
      ? [
          {
            label: t('studioRental:detail.balance'),
            value: balance ? amountAndState(balance) : t('studioRental:detail.paymentState.pending'),
          },
        ]
      : []),
    ...(rental.balance_due_date && ['payment_pending', 'balance_pending', 'balance_overdue'].includes(rental.stage)
      ? [
          {
            label: t(`studioRental:admin.detail.${rental.stage === 'balance_overdue' ? 'overdueSince' : 'dueUntil'}`),
            value: formatShortDay(rental.balance_due_date, locale),
          },
        ]
      : []),
    ...(lastPaid
      ? [{ label: t('studioRental:detail.method'), value: t(`payments:method.${lastPaid.payment_method_type}`) }]
      : []),
    ...(isCancelled
      ? [{ label: t('studioRental:admin.detail.reason'), value: cancellationText(rental.cancellation_reason, t) }]
      : []),
  ];

  return (
    <RentalDialog
      title={t('studioRental:admin.detail.title')}
      onClose={onClose}
      footer={
        isCancelled ? null : (
          <div className='flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end'>
            {isInReview ? null : (
              <Button
                type='button'
                color='alert'
                variant='text'
                className='min-h-11 justify-center sm:mr-auto'
                onClick={onCancel}
              >
                {t('studioRental:admin.cancel.action')}
              </Button>
            )}
            <Button
              type='button'
              color='primary'
              variant='outlined'
              className='min-h-11 justify-center'
              onClick={onEdit}
            >
              {t('studioRental:admin.edit.title')}
            </Button>
            {rental.can_register_cash && canReviewPayments ? (
              <Button
                type='button'
                color='primary'
                variant='solid'
                className='min-h-11 justify-center'
                onClick={onCash}
              >
                {t('studioRental:admin.cash.title')}
              </Button>
            ) : null}
            {isInReview && canReviewPayments ? (
              <Button
                type='button'
                color='primary'
                variant='solid'
                className='min-h-11 justify-center'
                onClick={() => navigate(PageURLS.admin.payments, { viewTransition: true })}
              >
                {t('studioRental:admin.detail.review')}
              </Button>
            ) : null}
          </div>
        )
      }
    >
      <dl className='m-0 text-sm' data-sentry-mask>
        {lines.map((line, index) => (
          <div
            key={`${line.label}-${index}`}
            className='flex justify-between gap-4 border-t border-border py-2 first:border-t-0'
          >
            <dt className='shrink-0'>{line.label}</dt>
            <dd className='m-0 min-w-0 text-right font-semibold wrap-anywhere'>{line.value}</dd>
          </div>
        ))}
      </dl>
    </RentalDialog>
  );
}

interface RentalActionDialogProps {
  rental: AdminRental;
  onClose: () => void;
  onDone: () => void;
  /** The rental changed meanwhile: the list has to be read again. */
  onOutdated: () => void;
}

/** Registers in cash the payment on screen, never another one. */
export function RentalCashDialog({ rental, onClose, onDone, onOutdated }: RentalActionDialogProps) {
  const { t } = useTranslation();
  // The list may be read again under this dialog: the payment stays the one the admin saw.
  const [payment] = useState(() => openPayment(rental));
  const [error, setError] = useState<unknown>(null);
  // Trying again after a lost answer could register the next payment, so it never does.
  const isClosed = error !== null && (isFinalError(error) || isUnknownResult(error));
  const { call: register, isLoading } = useCallablePromise((paymentId: string) =>
    DansshipAPI.studioRentalAdmin.registerCash(rental.id, paymentId),
  );

  const submit = async () => {
    if (!payment) return;

    const result = await register(payment.id);

    if (result.ok) {
      onDone();

      return;
    }

    setError(result.error ?? new Error('cash'));

    onOutdated();
  };

  return (
    <RentalDialog
      title={t('studioRental:admin.cash.title')}
      description={
        payment
          ? t(`studioRental:admin.cash.${payment.phase === 'deposit' ? 'textDeposit' : 'text'}`, {
              name: rental.person.full_name,
              amount: formatPrice(Number(payment.amount), rental.currency),
            })
          : undefined
      }
      error={
        error
          ? isUnknownResult(error)
            ? t('studioRental:admin.errors.cashUnknown')
            : rentalAdminErrorText(error, t)
          : null
      }
      isSaving={isLoading}
      canSave={Boolean(payment) && !isClosed}
      saveLabel={t('studioRental:admin.cash.action')}
      onSave={() => void submit()}
      onClose={onClose}
    />
  );
}

export function RentalCancelDialog({ rental, onClose, onDone, onOutdated }: RentalActionDialogProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<unknown>(null);
  const { call: cancel, isLoading } = useCallablePromise(() =>
    DansshipAPI.studioRentalAdmin.cancelRental(rental.id, reason.trim()),
  );
  const paid = Number(rental.paid_amount);

  const submit = async () => {
    const result = await cancel();

    if (result.ok) {
      onDone();

      return;
    }

    setError(result.error ?? new Error('cancel'));

    if (isFinalError(result.error)) onOutdated();
  };

  return (
    <RentalDialog
      title={t('studioRental:admin.cancel.title')}
      description={
        paid > 0
          ? t('studioRental:admin.cancel.textPaid', { amount: formatPrice(paid, rental.currency) })
          : t('studioRental:admin.cancel.text')
      }
      error={error ? rentalAdminErrorText(error, t) : null}
      isSaving={isLoading}
      canSave={reason.trim().length >= MIN_REASON_LENGTH && !isFinalError(error)}
      saveLabel={t('studioRental:admin.cancel.action')}
      cancelLabel={t('studioRental:admin.cancel.keep')}
      saveColor='alert'
      onSave={() => void submit()}
      onClose={onClose}
    >
      <Field label={t('studioRental:admin.cancel.reason')} hint={t('studioRental:admin.cancel.reasonHint')}>
        {id => (
          <Textarea
            id={id}
            maxLength={MAX_REASON_LENGTH}
            value={reason}
            onChange={event => setReason(event.target.value)}
          />
        )}
      </Field>
    </RentalDialog>
  );
}
