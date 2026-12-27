import { Trans, useTranslation } from 'react-i18next';

import { addCalendarDays } from './rental-schedule';
import { formatDayTitle, formatShortDay } from './rental-view';
import { OptionCard } from './wizard-pane';

import { PaymentAcceptance } from '@components/modules/payments/payment-acceptance';
import { PageURLS } from '@core/constants';
import { cn, colombiaToday, formatColombiaTimeRange, formatPrice, toCalendarDay, toColombiaDateKey } from '@helpers';
import { useDateLocale } from '@hooks';

import type { RentalPaymentOption, RentalQuote } from '@core/api';

interface RentalSummaryStepProps {
  title: string;
  quote: RentalQuote;
  /** The price of the last change is on its way. */
  isUpdating: boolean;
  /** The booking was sent: how much to pay can't change. */
  isLocked: boolean;
  option: RentalPaymentOption;
  onOptionChange: (option: RentalPaymentOption) => void;
  accepted: boolean;
  onAcceptedChange: (accepted: boolean) => void;
}

/** Every amount comes from the quote of the API; nothing is added up here. */
export function RentalSummaryStep({
  title,
  quote,
  isUpdating,
  isLocked,
  option,
  onOptionChange,
  accepted,
  onAcceptedChange,
}: RentalSummaryStepProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const money = (amount: string) => formatPrice(Number(amount), 'COP');
  const balanceDate = quote.balance_due_date ? formatShortDay(quote.balance_due_date, locale) : '';
  const isTomorrow =
    toColombiaDateKey(quote.dates[0].start_time) === addCalendarDays(toCalendarDay(colombiaToday()), 1);

  const lines = [
    { label: t('studioRental:wizard.summary.subtotal'), value: money(quote.base_amount) },
    ...(Number(quote.tax_amount) > 0
      ? [
          {
            label: t('studioRental:wizard.summary.tax', { rate: Number(quote.tax_rate_percentage) }),
            value: money(quote.tax_amount),
          },
        ]
      : []),
    { label: t('studioRental:wizard.summary.total'), value: money(quote.total) },
    ...(option === 'fifty_fifty' && quote.balance_amount
      ? [
          {
            label: t('studioRental:wizard.summary.balance', { date: balanceDate }),
            value: money(quote.balance_amount),
          },
        ]
      : []),
    ...(Number(quote.wallet_amount_applied) > 0
      ? [{ label: t('studioRental:wizard.summary.wallet'), value: `− ${money(quote.wallet_amount_applied)}` }]
      : []),
  ];

  return (
    <>
      <section className='rounded-2xl bg-muted p-5'>
        <h4 className='m-0 font-main text-base font-semibold'>{title}</h4>
        <ol className='m-0 mt-2.5 list-none p-0 text-sm'>
          {quote.dates.map((date, index) => (
            <li
              key={date.start_time}
              className='grid grid-cols-[1.375rem_minmax(0,1fr)_auto] gap-x-2 border-t border-border py-2.5'
            >
              <span className='font-semibold text-primary'>{index + 1}.</span>
              <span>
                <strong className='block font-semibold'>
                  {formatDayTitle(toColombiaDateKey(date.start_time), locale)}
                </strong>
                {formatColombiaTimeRange(date.start_time, date.end_time)}
              </span>
              <strong className='font-semibold'>{money(date.price)}</strong>
            </li>
          ))}
        </ol>
      </section>

      {!quote.can_split && isTomorrow ? (
        <p className='m-0 rounded-lg bg-muted px-3.5 py-3 text-sm font-medium'>
          {t('studioRental:wizard.summary.mustPayAll')}
        </p>
      ) : null}

      {quote.can_split && quote.deposit_amount ? (
        <section className='grid gap-2.5'>
          <h4 className='m-0 font-main text-[15px] font-semibold'>{t('studioRental:wizard.summary.howMuch')}</h4>
          <fieldset disabled={isLocked} className='m-0 grid min-w-0 gap-2.5 border-0 p-0 sm:grid-cols-2'>
            <OptionCard
              label={t('studioRental:wizard.summary.all', { amount: money(quote.total) })}
              hint={t('studioRental:wizard.summary.allHint')}
              isSelected={option === 'full'}
              onSelect={() => onOptionChange('full')}
            />
            <OptionCard
              label={t('studioRental:wizard.summary.half', { amount: money(quote.deposit_amount) })}
              hint={t('studioRental:wizard.summary.halfHint', { date: balanceDate })}
              isSelected={option === 'fifty_fifty'}
              onSelect={() => onOptionChange('fifty_fifty')}
            />
          </fieldset>
        </section>
      ) : null}

      <dl className={cn('m-0 text-sm transition-opacity', isUpdating && 'opacity-50')} aria-busy={isUpdating}>
        {lines.map(line => (
          <div key={line.label} className='flex items-baseline justify-between gap-4 py-1.5'>
            <dt>{line.label}</dt>
            <dd className='m-0 text-right font-semibold'>{line.value}</dd>
          </div>
        ))}
        <div className='mt-1 flex items-baseline justify-between gap-4 border-t border-border pt-3 text-base'>
          <dt className='font-semibold'>{t('studioRental:wizard.summary.dueNow')}</dt>
          <dd className='m-0 font-title text-xl font-bold text-primary'>{money(quote.amount_to_charge)}</dd>
        </div>
      </dl>

      <PaymentAcceptance
        accepted={accepted}
        onAcceptedChange={onAcceptedChange}
        title={t('studioRental:wizard.summary.beforeConfirm')}
      >
        <Trans
          i18nKey='studioRental:wizard.summary.terms'
          components={{
            LinkTerms: (
              <a
                href={PageURLS.legal}
                target='_blank'
                rel='noreferrer'
                className='font-semibold text-primary underline-offset-4 hover:underline'
              />
            ),
          }}
        />
      </PaymentAcceptance>
    </>
  );
}
