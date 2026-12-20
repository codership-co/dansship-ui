import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { GiftClaimPopup } from './gift-claim-popup';
import { isGiftPopupQuiet } from './gift-popup-routes';

import { useAuth } from '@contexts';
import { DansshipAPI, type GiftListItem } from '@core/api';
import { PageURLS } from '@core/constants';
import { colombiaToday, giftClaimSearch, lastGiftPopupDay, markGiftPopupShown, toCalendarDay } from '@helpers';
import { RESUME_REVALIDATE, usePageResume, usePromise } from '@hooks';

interface GiftClaimPopupHostProps {
  /** Something else has the person's attention (a class panel, a checkout, a survey): wait, even if already open. */
  isBlocked: boolean;
  /** True while surveys must wait: the gift is being looked up, is pending or was shown this visit. */
  onPriorityChange: (hasPriority: boolean) => void;
}

/** Unclaimed gift pop-up for any signed-in person, whatever the role (ADR-074, addendum 2026-12-20). */
export function GiftClaimPopupHost(props: GiftClaimPopupHostProps) {
  const { ready, isAuthenticated, user } = useAuth();

  return ready && isAuthenticated && user ? (
    <PersonGiftPopup key={String(user.id)} userId={String(user.id)} {...props} />
  ) : null;
}

const bogotaDay = () => toCalendarDay(colombiaToday());

function PersonGiftPopup({ userId, isBlocked, onPriorityChange }: GiftClaimPopupHostProps & { userId: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  // The clock and localStorage are kept in state: read while rendering, the React Compiler would cache them.
  const [today, setToday] = useState(bogotaDay);
  const [lastShownDay, setLastShownDay] = useState(() => lastGiftPopupDay(userId));
  const [isOpen, setIsOpen] = useState(false);
  const [shownThisVisit, setShownThisVisit] = useState<string | null>(null);
  const [hasGifts, setHasGifts] = useState<boolean | null>(null);

  // An app left open overnight gets its new day when the person comes back to it.
  usePageResume(() => {
    setToday(bogotaDay());
    setLastShownDay(lastGiftPopupDay(userId));
  });

  const isQuiet = useMemo(() => isGiftPopupQuiet(location), [location]);
  const isDoneToday = lastShownDay === today;
  const shouldAsk = !isQuiet && (isOpen || !isDoneToday);
  const hasPriority = isOpen || shownThisVisit === today || (!isDoneToday && hasGifts !== false);

  useEffect(() => {
    onPriorityChange(hasPriority);
  }, [hasPriority, onPriorityChange]);

  if (!shouldAsk) return null;

  const markShown = () => {
    const day = bogotaDay();
    markGiftPopupShown(userId, day);
    setToday(day);
    setLastShownDay(day);
    setShownThisVisit(day);
  };

  const show = () => {
    markShown();
    setIsOpen(true);
  };

  // Marked again: closed the morning after it was shown, that day is done too.
  const close = () => {
    markShown();
    setIsOpen(false);
  };

  const openGifts = (gifts: Array<GiftListItem>) => {
    const cardCode = gifts.length === 1 ? gifts[0].card_code : null;

    close();
    navigate(
      cardCode
        ? `${PageURLS.gifts.claim}${giftClaimSearch({ kind: 'code', value: cardCode })}`
        : PageURLS.profile.gifts,
      { viewTransition: true },
    );
  };

  return (
    <ClaimableGifts
      isOpen={isOpen}
      isBlocked={isBlocked}
      onAnswer={setHasGifts}
      onShow={show}
      onClose={close}
      onOpenGifts={openGifts}
    />
  );
}

/** Rejects on failure, so a failed refresh keeps the gifts already on screen. */
async function loadClaimableGifts(): Promise<Array<GiftListItem>> {
  const { data, ok, error } = await DansshipAPI.gifts.listReceived();

  if (!ok) throw error;

  return data.filter(gift => gift.can_claim);
}

interface ClaimableGiftsProps {
  isOpen: boolean;
  isBlocked: boolean;
  onAnswer: (hasGifts: boolean) => void;
  onShow: () => void;
  onClose: () => void;
  onOpenGifts: (gifts: Array<GiftListItem>) => void;
}

/** Mounted only while the pop-up may show, so a gift claimed meanwhile is never offered from an old answer. */
function ClaimableGifts({ isOpen, isBlocked, onAnswer, onShow, onClose, onOpenGifts }: ClaimableGiftsProps) {
  const { response: gifts, error } = usePromise(loadClaimableGifts, true, [], RESUME_REVALIDATE);
  const isAnswered = Boolean(gifts || error);
  const hasGifts = Boolean(gifts?.length);

  useEffect(() => {
    if (isAnswered) onAnswer(hasGifts);
  }, [hasGifts, isAnswered, onAnswer]);

  useEffect(() => {
    if (hasGifts && !isOpen && !isBlocked) onShow();

    if (isAnswered && !hasGifts && isOpen) onClose();
    // The callbacks change on every render; only these facts open or close it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasGifts, isAnswered, isBlocked, isOpen]);

  return gifts?.length ? (
    <GiftClaimPopup
      gifts={gifts}
      isOpen={isOpen && !isBlocked}
      onClose={onClose}
      onOpenGifts={() => onOpenGifts(gifts)}
    />
  ) : null;
}
