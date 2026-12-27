import { ActionModal } from 'polpo/components';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuCalendar, LuCreditCard, LuLayers, LuReceipt } from 'react-icons/lu';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import { hasItems, initialItems, type RentableSpace, spaceName, toSelection } from './rentable-space';
import { RentalChosenDates } from './rental-chosen-dates';
import { isLostAnswer, isScheduleTaken, isSplitNotAvailable, rentalErrorText } from './rental-errors';
import { RentalPaymentForm } from './rental-payment-form';
import {
  addCalendarDays,
  pickHour,
  type RentalDate,
  repeatWeekly,
  setDate,
  takenDates,
  toTimeRange,
} from './rental-schedule';
import { RentalSpaceStep } from './rental-space-step';
import { RentalSummaryStep } from './rental-summary-step';
import { datesSummary, payablePayment, spaceTitle } from './rental-view';
import { DAYS_PER_VIEW, RentalWeekPicker } from './rental-week-picker';
import { useFreeTimes } from './use-free-times';
import { useRentalQuote } from './use-rental-quote';
import { WizardPane } from './wizard-pane';

import { FormStepperLayout } from '@components/layouts/form-stepper-layout';
import { useHoldCampaigns } from '@contexts';
import {
  DansshipAPI,
  type RentalBooking,
  type RentalItemQuantity,
  type RentalPaymentOption,
  type RentalQuotePayload,
  type RentalSpaces,
} from '@core/api';
import { PageURLS } from '@core/constants';
import { cn, colombiaToday, formatPrice, toCalendarDay } from '@helpers';
import { useDateLocale } from '@hooks';

enum WizardStep {
  SPACE = 'SPACE',
  DATES = 'DATES',
  SUMMARY = 'SUMMARY',
  PAYMENT = 'PAYMENT',
}

type RentalRules = Pick<RentalSpaces, 'rate_hours' | 'min_charged_hours' | 'bulk_min_dates'>;

interface StudioRentalBookingWizardProps {
  space: RentableSpace;
  rules: RentalRules;
  isOpen: boolean;
  onClose: () => void;
}

export function StudioRentalBookingWizard({ space, rules, isOpen, onClose }: StudioRentalBookingWizardProps) {
  const navigate = useNavigate();
  const [booked, setBooked] = useState<RentalBooking | null>(null);
  const [isBooking, setIsBooking] = useState(false);
  const [isUnanswered, setIsUnanswered] = useState(false);

  useHoldCampaigns(isOpen);

  const leave = () => {
    if (isBooking) return;

    onClose();

    // The schedule is held, or may be: the person finds it there.
    if (booked || isUnanswered) navigate(PageURLS.studioRentalRequests, { viewTransition: true });
  };

  return (
    <ActionModal
      closeOnClickOutside={false}
      backCard
      lineOnTop
      icon={LuCalendar}
      isOpen={isOpen}
      onClose={leave}
      className='w-dvw max-w-[100dvw] overflow-x-clip rounded-none p-0 sm:w-[96dvw] sm:max-w-[96dvw] sm:rounded-xl xl:max-w-7xl'
    >
      <WizardContent
        space={space}
        rules={rules}
        booked={booked}
        onBooked={setBooked}
        isBooking={isBooking}
        onBookingChange={setIsBooking}
        isUnanswered={isUnanswered}
        onUnansweredChange={setIsUnanswered}
        onClose={leave}
        onDone={onClose}
      />
    </ActionModal>
  );
}

interface WizardContentProps {
  space: RentableSpace;
  rules: RentalRules;
  booked: RentalBooking | null;
  onBooked: (rental: RentalBooking) => void;
  isBooking: boolean;
  onBookingChange: (isBooking: boolean) => void;
  /** The answer to the booking was lost: it may exist, so only the same one can be sent again. */
  isUnanswered: boolean;
  onUnansweredChange: (isUnanswered: boolean) => void;
  /** Leaves without finishing. */
  onClose: () => void;
  /** Closes the window; the caller navigates on its own. */
  onDone: () => void;
}

function WizardContent({
  space,
  rules,
  booked,
  onBooked,
  isBooking,
  onBookingChange,
  isUnanswered,
  onUnansweredChange,
  onClose,
  onDone,
}: WizardContentProps) {
  const { t, i18n } = useTranslation();
  const locale = useDateLocale();
  const navigate = useNavigate();
  const withSpaceStep = hasItems(space);
  const today = useMemo(() => toCalendarDay(colombiaToday()), []);

  const [step, setStep] = useState(withSpaceStep ? WizardStep.SPACE : WizardStep.DATES);
  const [items, setItems] = useState(() => initialItems(space));
  const [firstDay, setFirstDay] = useState(today);
  const [dates, setDates] = useState<Array<RentalDate>>([]);
  const [option, setOption] = useState<RentalPaymentOption>('full');
  const [accepted, setAccepted] = useState(false);
  const [isRepeating, setIsRepeating] = useState(false);
  const [wasTaken, setWasTaken] = useState(false);
  // One id per content: retrying the same rental never creates it twice.
  const requestIds = useRef(new Map<string, string>());

  const selection = useMemo(() => toSelection(space, items), [items, space]);
  const { free, hasError: hasFreeError, load, reset } = useFreeTimes(selection);
  const isChoosingDates = step === WizardStep.DATES;

  const loadWeek = useCallback(() => load(firstDay, addCalendarDays(firstDay, DAYS_PER_VIEW - 1)), [firstDay, load]);

  useEffect(() => {
    if (isChoosingDates) void loadWeek();
  }, [isChoosingDates, loadWeek]);

  const chosenDates = useRef(dates);

  useEffect(() => {
    chosenDates.current = dates;
  }, [dates]);

  // Dates kept from another space or a failed booking: some may be taken now, in any week.
  useEffect(() => {
    const first = chosenDates.current[0];
    const last = chosenDates.current.at(-1);

    if (isChoosingDates && first && last) void load(first.day, last.day);
  }, [isChoosingDates, load]);

  const taken = takenDates(free, dates);
  const isSpaceReady = items === null || items.length > 0;
  const quotePayload: RentalQuotePayload | null =
    isSpaceReady && dates.length > 0 && taken.length === 0
      ? { ...selection, dates: dates.map(toTimeRange), payment_option: option }
      : null;
  const { quote, latestQuote, error: quoteError, isLoading: isQuoting, retry } = useRentalQuote(quotePayload);

  useEffect(() => {
    if (option === 'fifty_fifty' && isSplitNotAvailable(quoteError)) setOption('full');
  }, [option, quoteError]);

  const name = spaceName(space);
  const title = items?.length
    ? spaceTitle({ name, items }, t, i18n.language)
    : withSpaceStep && !items
      ? `${name} · ${t('studioRental:browse.wholeRoom')}`
      : name;
  const when = datesSummary(dates.map(toTimeRange), t, locale);
  const money = (amount: string) => formatPrice(Number(amount), 'COP');

  const changeItems = (next: Array<RentalItemQuantity> | null) => {
    setItems(next);
    setOption('full');
  };

  const changeDates = (next: Array<RentalDate>) => {
    setDates(next);
    setOption('full');
    setWasTaken(false);
  };

  const pick = (day: string, hour: number) => {
    const current = dates.find(date => date.day === day);

    changeDates(setDate(dates, day, pickHour(free, current, day, hour, rules.min_charged_hours)));
  };

  const repeat = async (date: RentalDate, sessions: number) => {
    const next = repeatWeekly(dates, date, sessions);

    setIsRepeating(true);

    const isLoaded = await load(addCalendarDays(date.day, 7), addCalendarDays(date.day, (sessions - 1) * 7));

    setIsRepeating(false);

    if (!isLoaded) {
      toast.error(t('studioRental:wizard.dates.loadError'));

      return false;
    }

    changeDates(next);

    return true;
  };

  const openDetail = (rental: RentalBooking) => {
    const [firstPayment] = rental.payments;
    const intent = firstPayment ? `&intentId=${firstPayment.id}` : '';

    onDone();
    navigate(`${PageURLS.studioRentalDetail(rental.id)}${intent}&checkout=1`, { viewTransition: true });
  };

  const book = async () => {
    if (!quotePayload || !accepted) return;

    const key = JSON.stringify(quotePayload);
    const requestId = requestIds.current.get(key) ?? crypto.randomUUID();

    requestIds.current.set(key, requestId);
    onBookingChange(true);

    const { ok, data, error } = await DansshipAPI.studioRental.createBooking({
      ...quotePayload,
      terms_accepted: true,
      request_id: requestId,
    });

    onBookingChange(false);
    onUnansweredChange(!ok && isLostAnswer(error));

    if (ok) {
      // The wallet covered what is due now, even if a balance is left for later.
      if (data.status !== 'pending_payment' || !payablePayment(data)) {
        openDetail(data);

        return;
      }

      onBooked(data);
      setStep(WizardStep.PAYMENT);

      return;
    }

    if (isScheduleTaken(error)) {
      reset();
      setWasTaken(true);
      setStep(WizardStep.DATES);

      return;
    }

    toast.error(isLostAnswer(error) ? t('studioRental:errors.lostAnswer') : rentalErrorText(error, t));
  };

  const wholePrice = space.kind === 'group' ? space.group.price : space.room.price;
  const perHours = (price: string) => t('studioRental:wizard.price', { price: money(price), hours: rules.rate_hours });

  const footPrice = () => {
    if (!isSpaceReady) return t('studioRental:wizard.space.none');

    if (quoteError) return rentalErrorText(quoteError, t, 'quote');

    if (isQuoting) return t('studioRental:wizard.calculating');

    if (quote) return t('studioRental:wizard.total', { amount: money(quote.total) });

    return !items && wholePrice ? perHours(wholePrice.price) : '';
  };

  const bulkTip = () => {
    if (dates.length !== rules.bulk_min_dates - 1) return null;

    if (items || !wholePrice) return t('studioRental:wizard.dates.bulkTip');

    return Number(wholePrice.bulk_price) < Number(wholePrice.price)
      ? t('studioRental:wizard.dates.bulkTipPrice', { price: money(wholePrice.bulk_price), hours: rules.rate_hours })
      : null;
  };

  const spaceForm =
    space.kind === 'room' ? (
      <WizardPane
        title={t('studioRental:wizard.space.title')}
        subtitle={t('studioRental:wizard.space.subtitle')}
        footTitle={title}
        footText={footPrice()}
        back={{ label: t('common:cancel'), onClick: onClose }}
        next={{ label: t('common:next'), onClick: () => setStep(WizardStep.DATES), disabled: !isSpaceReady }}
      >
        <RentalSpaceStep room={space.room} rateHours={rules.rate_hours} items={items} onChange={changeItems} />
      </WizardPane>
    ) : null;

  const datesForm = (
    <WizardPane
      title={t('studioRental:wizard.dates.title')}
      subtitle={t('studioRental:wizard.dates.subtitle')}
      footTitle={when || title}
      footText={taken.length > 0 ? t('studioRental:wizard.dates.footTaken', { count: taken.length }) : footPrice()}
      isFootWarning={taken.length > 0 || Boolean(quoteError)}
      back={
        withSpaceStep
          ? { label: t('common:back'), onClick: () => setStep(WizardStep.SPACE), disabled: isRepeating }
          : { label: t('common:cancel'), onClick: onClose }
      }
      next={{ label: t('common:next'), onClick: () => setStep(WizardStep.SUMMARY), disabled: !quote || isRepeating }}
    >
      {wasTaken ? (
        <p
          role='alert'
          className='m-0 rounded-lg border border-alert-800 bg-alert-100 px-3.5 py-3 text-sm font-medium text-alert-800'
        >
          {t('studioRental:wizard.dates.conflict')}
        </p>
      ) : null}
      <fieldset disabled={isRepeating} className='contents'>
        <RentalWeekPicker
          firstDay={firstDay}
          canGoBack={firstDay > today}
          free={free}
          hasError={hasFreeError}
          dates={dates}
          onMove={days => setFirstDay(addCalendarDays(firstDay, days))}
          onRetry={() => void loadWeek()}
          onPick={pick}
        />
        {dates.length > 0 ? (
          <RentalChosenDates
            free={free}
            dates={dates}
            tip={bulkTip()}
            isRepeating={isRepeating}
            onChange={changeDates}
            onRepeat={repeat}
          />
        ) : (
          <div className='grid min-h-36 flex-1 place-content-center justify-items-center gap-2.5 p-6 text-center font-medium text-muted-foreground'>
            <LuCalendar className='size-9 text-primary' aria-hidden />
            <span className='max-w-[30ch]'>{t('studioRental:wizard.dates.empty')}</span>
          </div>
        )}
      </fieldset>
    </WizardPane>
  );

  const shownQuote = quote ?? latestQuote;
  const isWalletCovered = Boolean(shownQuote && Number(shownQuote.amount_to_charge) === 0);
  const footNow = () => {
    if (quoteError) return rentalErrorText(quoteError, t, 'quote');

    if (!quote) return t('studioRental:wizard.calculating');

    const amount = isWalletCovered
      ? t('studioRental:wizard.summary.footWallet', { amount: money(quote.wallet_amount_applied) })
      : t('studioRental:wizard.summary.footNow', { amount: money(quote.amount_to_charge) });

    return accepted ? amount : `${amount} · ${t('studioRental:wizard.summary.footTerms')}`;
  };

  const summaryForm = (
    <WizardPane
      title={t('studioRental:wizard.summary.title')}
      subtitle={t(`studioRental:wizard.summary.${isWalletCovered ? 'subtitleWallet' : 'subtitle'}`)}
      footTitle={when}
      footText={footNow()}
      isFootWarning={Boolean(quoteError)}
      back={{ label: t('common:back'), onClick: () => setStep(WizardStep.DATES), disabled: isUnanswered }}
      next={
        quoteError
          ? { label: t('studioRental:wizard.quoteRetry'), onClick: retry, disabled: false }
          : {
              label: t(`studioRental:wizard.summary.${isWalletCovered ? 'confirm' : 'book'}`),
              onClick: () => void book(),
              disabled: !accepted || !quote,
              isLoading: isBooking,
            }
      }
    >
      {shownQuote ? (
        <RentalSummaryStep
          title={title}
          quote={shownQuote}
          isUpdating={!quote}
          isLocked={isBooking || isUnanswered}
          option={option}
          onOptionChange={setOption}
          accepted={accepted}
          onAcceptedChange={setAccepted}
        />
      ) : null}
    </WizardPane>
  );

  const payment = booked ? payablePayment(booked) : undefined;
  const paymentForm =
    booked && payment ? (
      <RentalPaymentForm
        rental={booked}
        payment={payment}
        leaveLabel={t('studioRental:payment.payLater')}
        onLeave={onClose}
        onSent={() => openDetail(booked)}
      />
    ) : null;

  const steps = [
    ...(withSpaceStep
      ? [
          {
            title: t('studioRental:wizard.steps.space'),
            subtitle: '',
            step: WizardStep.SPACE,
            Icon: LuLayers,
            form: spaceForm,
          },
        ]
      : []),
    {
      title: t('studioRental:wizard.steps.dates'),
      subtitle: '',
      step: WizardStep.DATES,
      Icon: LuCalendar,
      form: datesForm,
    },
    {
      title: t('studioRental:wizard.steps.summary'),
      subtitle: '',
      step: WizardStep.SUMMARY,
      Icon: LuReceipt,
      form: summaryForm,
    },
    ...(isWalletCovered && !booked
      ? []
      : [
          {
            title: t('studioRental:wizard.steps.payment'),
            subtitle: '',
            step: WizardStep.PAYMENT,
            Icon: LuCreditCard,
            form: paymentForm,
          },
        ]),
  ];

  return (
    <section
      className='m-auto h-auto w-full max-w-full overflow-x-clip border-0 bg-transparent p-0 shadow-none sm:w-[96dvw] sm:max-w-[96dvw] xl:max-w-7xl'
      aria-label={t('studioRental:browse.rentNamed', { name })}
      data-sentry-mask
    >
      <FormStepperLayout
        className={cn(
          'm-auto min-w-0 overflow-x-clip overflow-y-auto rounded-none sm:rounded-xl',
          'w-full max-w-full',
          'h-dvh md:h-[88dvh]',
          'max-h-dvh sm:max-h-[96dvh]',
        )}
        steps={steps}
        currentStep={step}
        hideStepHeading
        compactMobileStrip
      />
    </section>
  );
}
