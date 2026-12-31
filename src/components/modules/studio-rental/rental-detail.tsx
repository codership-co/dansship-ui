import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft } from 'react-icons/lu';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import {
  balanceDeadline,
  coveredAmount,
  datesSummary,
  formatDayTitle,
  formatShortDay,
  payablePayment,
  paymentOfPhase,
  paymentState,
  RENTAL_STATE_CLASS,
  rentalNextStep,
  rentalState,
  spaceTitle,
} from './rental-view';
import { useRentalActions } from './use-rental-actions';

import { Badge } from '@components/ui';
import { DansshipAPI, type RentalBooking } from '@core/api';
import { PageURLS } from '@core/constants';
import { formatColombiaTimeRange, formatPrice, toColombiaDateKey } from '@helpers';
import { useCallablePromise, useDateLocale } from '@hooks';

interface RentalDetailProps {
  rental: RentalBooking;
  onChanged: () => void;
}

export function RentalDetail({ rental, onChanged }: RentalDetailProps) {
  const { t, i18n } = useTranslation();
  const locale = useDateLocale();
  const navigate = useNavigate();
  const { pay, cancel, dialogs } = useRentalActions(onChanged);
  const { call: getProofUrl, isLoading: isOpeningProof } = useCallablePromise((id: string) =>
    DansshipAPI.payments.getProofViewUrl(id),
  );
  const state = rentalState(rental);
  const next = rentalNextStep(rental, t, locale);
  const money = (amount: string) => formatPrice(Number(amount), rental.currency);
  const withProof = rental.payments.filter(payment => payment.has_proof).at(-1);
  const deposit = paymentOfPhase(rental, 'deposit');
  const balance = paymentOfPhase(rental, 'balance');
  const lastPayment = paymentOfPhase(rental, 'full') ?? balance ?? deposit;
  const amountAndState = (payment: NonNullable<typeof deposit>) =>
    `${formatPrice(coveredAmount(payment), rental.currency)} · ${t(`studioRental:detail.paymentState.${paymentState(payment)}`)}`;

  const balanceDay = balanceDeadline(rental);

  const lines = [
    { label: t('studioRental:detail.total'), value: money(rental.total_price) },
    ...(deposit ? [{ label: t('studioRental:detail.deposit'), value: amountAndState(deposit) }] : []),
    ...(rental.payment_option === 'fifty_fifty' && state !== 'cancelled'
      ? [
          {
            label: balanceDay
              ? t('studioRental:detail.balanceUntil', { date: formatShortDay(balanceDay, locale) })
              : t('studioRental:detail.balance'),
            value: balance ? amountAndState(balance) : t('studioRental:detail.paymentState.pending'),
          },
        ]
      : []),
    ...rental.payments
      .filter(
        payment =>
          Number(payment.wallet_amount_applied) > 0 && ['paid', 'review', 'pending'].includes(paymentState(payment)),
      )
      .map(payment => ({ label: t('studioRental:detail.wallet'), value: money(payment.wallet_amount_applied) })),
    ...(lastPayment
      ? [{ label: t('studioRental:detail.method'), value: t(`payments:method.${lastPayment.payment_method_type}`) }]
      : []),
  ];

  const viewProof = async (id: string) => {
    const { ok, data } = await getProofUrl(id);

    if (ok) {
      window.open(data.view_url, '_blank', 'noopener,noreferrer');
    } else {
      toast.error(t('payments:proofViewFailed'));
    }
  };

  return (
    <div className='mx-auto grid max-w-3xl gap-5' data-sentry-mask>
      <div>
        <Button
          type='button'
          color='primary'
          variant='text'
          size='small'
          className='flex min-h-11 items-center gap-1.5 px-0'
          onClick={() => navigate(PageURLS.studioRentalRequests, { viewTransition: true })}
        >
          <LuArrowLeft aria-hidden />
          {t('studioRental:mine.title')}
        </Button>
      </div>
      <header className='grid gap-2'>
        <Badge className={RENTAL_STATE_CLASS[state]}>{t(`studioRental:state.${state}`)}</Badge>
        <h2 className='m-0 text-primary'>{t(`studioRental:detail.headline.${state}`)}</h2>
        {next ? <p className='m-0 text-muted-foreground'>{next}</p> : null}
      </header>
      <section className='rounded-2xl border border-border bg-white p-5'>
        <h3 className='m-0 font-main text-lg font-semibold'>{spaceTitle(rental.space, t, i18n.language)}</h3>
        <p className='m-0 font-medium'>{datesSummary(rental.dates, t, locale)}</p>
        {rental.dates.length > 1 ? (
          <ol className='m-0 mt-2.5 list-none p-0 text-sm'>
            {rental.dates.map((date, index) => (
              <li
                key={date.start_time}
                className='grid grid-cols-[1.375rem_minmax(0,1fr)] gap-x-2 border-t border-border py-2.5 sm:grid-cols-[1.375rem_minmax(0,1fr)_auto]'
              >
                <span className='font-semibold text-primary'>{index + 1}.</span>
                <span>{formatDayTitle(toColombiaDateKey(date.start_time), locale)}</span>
                <span className='col-start-2 sm:col-start-3'>
                  {formatColombiaTimeRange(date.start_time, date.end_time)}
                </span>
              </li>
            ))}
          </ol>
        ) : null}
      </section>
      <section className='rounded-2xl border border-border bg-white p-5'>
        <h3 className='m-0 mb-1.5 font-main text-lg font-semibold'>{t('studioRental:detail.payment')}</h3>
        <dl className='m-0 text-sm'>
          {lines.map((line, index) => (
            <div key={`${line.label}-${index}`} className='flex items-baseline justify-between gap-4 py-1.5'>
              <dt>{line.label}</dt>
              <dd className='m-0 text-right font-semibold'>{line.value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div className='flex flex-wrap gap-2'>
        {payablePayment(rental) ? (
          <Button type='button' color='primary' variant='solid' className='min-h-11' onClick={() => pay(rental)}>
            {t(`studioRental:mine.${state === 'balance' ? 'payBalance' : 'pay'}`)}
          </Button>
        ) : null}
        {state === 'cancelled' || state === 'done' ? (
          <Button
            type='button'
            color='primary'
            variant='solid'
            className='min-h-11'
            onClick={() => navigate(PageURLS.studioRentalBrowse, { viewTransition: true })}
          >
            {t('studioRental:detail.again')}
          </Button>
        ) : null}
        {withProof ? (
          <Button
            type='button'
            color='primary'
            variant='outlined'
            className='min-h-11'
            isLoading={isOpeningProof}
            onClick={() => void viewProof(withProof.id)}
          >
            {t('studioRental:detail.viewProof')}
          </Button>
        ) : null}
        {rental.can_cancel ? (
          <Button type='button' color='primary' variant='text' className='min-h-11' onClick={() => cancel(rental)}>
            {t('studioRental:mine.cancel')}
          </Button>
        ) : null}
      </div>
      {dialogs}
    </div>
  );
}
