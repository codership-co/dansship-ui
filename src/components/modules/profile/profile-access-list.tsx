import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { type IconType } from 'react-icons';
import { LuBookmark, LuCalendarHeart, LuDoorOpen, LuFileText, LuGift, LuUsers, LuWallet } from 'react-icons/lu';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { dayAndMonth } from '../rewards/reward-text';
import { isPastRental, sortByFirstDate } from '../studio-rental/rental-view';

import { FEATURE_FLAG, useAuth, useEnabledFeatureFlag, useStudentSession } from '@contexts';
import { DansshipAPI } from '@core/api';
import { PageURLS } from '@core/constants';
import { cn, formatPrice, toColombiaDateKey, upcomingReservations } from '@helpers';
import { useCanHaveFamily, usePromise } from '@hooks';

interface Access {
  label: string;
  to: string;
  icon: IconType;
  /** One data point; undefined while it loads or when it could not be read. */
  value?: string | null;
  /** Something is waiting for them. */
  isPending?: boolean;
}

/** «Mis Reservas» and what is not in the menu, one data point per row, and the code to invite friends (ADR-093). */
export function ProfileAccessList() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const accesses = useProfileAccesses();

  return (
    <section
      aria-label={t('profile:access.title')}
      className='self-start overflow-hidden rounded-2xl border border-border bg-white'
      data-sentry-mask
    >
      {accesses.map(({ label, to, icon: Icon, value, isPending }) => (
        <Link
          key={to}
          to={to}
          viewTransition
          className='flex min-h-16 items-center gap-3 border-b border-border px-4 py-2.5 text-foreground hover:bg-secondary-200'
        >
          <Icon aria-hidden className='size-5.5 flex-none text-primary' />
          <span className='text-[15px] font-medium'>{label}</span>
          {value ? (
            <span
              className={cn(
                'ml-auto truncate text-right font-title text-[17px] leading-tight font-bold text-primary',
                isPending && 'flex-none rounded-full bg-tertiary px-3 pt-1.5 pb-1',
              )}
            >
              {value}
            </span>
          ) : null}
        </Link>
      ))}
      {user?.referralCode ? <InviteFriends code={user.referralCode} /> : null}
    </section>
  );
}

function useProfileAccesses(): Array<Access> {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { canHaveFamily } = useCanHaveFamily();
  const hasPaymentDocuments = user?.cuentaDeCobroEnabled === true || user?.isPayee === true;
  const hasBookings = useEnabledFeatureFlag([
    FEATURE_FLAG.areUserPagesEnabled,
    FEATURE_FLAG.isMyAccountBookingsPageEnabled,
  ]);
  const hasRentals = useEnabledFeatureFlag([
    FEATURE_FLAG.areUserPagesEnabled,
    FEATURE_FLAG.isStudioRentalRequestsPageEnabled,
  ]);
  const hasFigures = useEnabledFeatureFlag([FEATURE_FLAG.areUserPagesEnabled, FEATURE_FLAG.isFigureSavedPageEnabled]);

  const documents = usePromise(() => DansshipAPI.instructorPayments.listPaymentDocuments(), hasPaymentDocuments);
  const { bookings, bookingsResponse } = useStudentSession();
  const registrations = usePromise(() => DansshipAPI.eventos.listMyRegistrations({ scope: 'upcoming' }), hasBookings);
  const participations = usePromise(() => DansshipAPI.participation.listMine('upcoming'), hasBookings);
  const gifts = usePromise(() => DansshipAPI.gifts.listReceived());
  const wallet = usePromise(() => DansshipAPI.wallets.getMine());
  const rentals = usePromise(() => DansshipAPI.studioRental.getMyBookings(), hasRentals);
  const family = usePromise(() => DansshipAPI.family.listMine(), canHaveFamily);
  const figures = usePromise(() => DansshipAPI.figures.getSavedFigures(), hasFigures);

  const received = gifts.response?.data;
  const giftsToOpen = received?.filter(gift => gift.can_claim).length ?? 0;
  const toConfirm = documents.response?.data?.months.filter(month => month.status === 'issued').length ?? 0;
  const now = Date.now();
  const nextRental = sortByFirstDate((rentals.response?.data ?? []).filter(rental => !isPastRental(rental)))
    .flatMap(rental => rental.dates.map(date => date.start_time))
    .filter(start => new Date(start).getTime() > now)
    .sort((left, right) => new Date(left).getTime() - new Date(right).getTime())[0];
  const hasLoadedBookings =
    bookingsResponse?.data &&
    registrations.response?.data &&
    participations.response?.data &&
    (!hasRentals || rentals.response?.data);
  const nextReservation = upcomingReservations({
    bookings,
    registrations: registrations.response?.data,
    participations: participations.response?.data,
    rentals: rentals.response?.data,
  })[0];
  const minors = family.response?.data?.minors.filter(minor => minor.is_active !== false);

  return [
    hasPaymentDocuments && {
      label: t('profile:paymentDocuments.nav'),
      to: PageURLS.profile.paymentDocuments,
      icon: LuFileText,
      value: toConfirm ? t('profile:access.toConfirm', { count: toConfirm }) : undefined,
      isPending: toConfirm > 0,
    },
    hasBookings && {
      label: t('nav:menuBookings'),
      to: PageURLS.profile.bookings,
      icon: LuCalendarHeart,
      value: hasLoadedBookings
        ? nextReservation
          ? dayAndMonth(toColombiaDateKey(nextReservation.startsAt))
          : t('profile:access.noBookings')
        : undefined,
    },
    {
      label: t('profile:gifts.nav'),
      to: PageURLS.profile.gifts,
      icon: LuGift,
      value:
        received &&
        (giftsToOpen
          ? t('profile:access.toOpen', { count: giftsToOpen })
          : String(received.length || t('profile:access.noGifts'))),
      isPending: giftsToOpen > 0,
    },
    {
      label: t('profile:wallet.nav'),
      to: PageURLS.profile.wallet,
      icon: LuWallet,
      value: wallet.response?.data && formatPrice(wallet.response.data.balance, 'COP'),
    },
    hasRentals && {
      label: t('profile:access.rentals'),
      to: PageURLS.studioRentalRequests,
      icon: LuDoorOpen,
      value:
        rentals.response?.data &&
        (nextRental ? dayAndMonth(toColombiaDateKey(nextRental)) : t('profile:access.noRentals')),
    },
    canHaveFamily && {
      label: t('family:tab'),
      to: PageURLS.profile.family,
      icon: LuUsers,
      value:
        minors &&
        (minors.length
          ? minors.map(minor => minor.given_name?.trim() || minor.full_name).join(', ')
          : t('profile:access.addFamily')),
    },
    hasFigures && {
      label: t('profile:access.figures'),
      to: PageURLS.figureSaved,
      icon: LuBookmark,
      value: figures.response?.data && String(figures.response.data.length),
    },
  ].filter(access => access !== false);
}

function InviteFriends({ code }: { code: string }) {
  const { t } = useTranslation();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(t('profile:referral.copied'));
    } catch {
      toast.error(t('profile:referral.copyFailed'));
    }
  };

  return (
    <div className='grid gap-3.5 bg-secondary-400 px-4 py-5'>
      <div className='grid gap-1'>
        <h3 className='m-0 font-title text-xl leading-tight font-bold tracking-normal text-primary'>
          {t('profile:referral.title')}
        </h3>
        <p className='m-0 text-sm'>{t('profile:referral.help')}</p>
      </div>
      <div className='flex items-center justify-between gap-3 rounded-xl bg-white py-1.5 pr-1.5 pl-4'>
        <div>
          <p className='m-0 text-[13px] font-medium'>{t('profile:referral.code')}</p>
          <p className='m-0 font-title text-[22px] leading-none font-bold tracking-wider text-primary'>{code}</p>
        </div>
        <Button color='primary' size='small' onClick={() => void copy()}>
          {t('profile:referral.copy')}
        </Button>
      </div>
    </div>
  );
}
