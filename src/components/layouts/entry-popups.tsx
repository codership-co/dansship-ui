import { useEffect, useState } from 'react';

import { CampaignOverlayHost } from '@components/modules/campaigns/campaign-overlay-host';
import { GiftClaimPopupHost } from '@components/modules/gifts/gift-claim-popup-host';
import { MedalCelebrationHost } from '@components/modules/rewards/medal-celebration-host';
import { useAreCampaignsOnHold } from '@contexts';
import { useRouterLoading } from '@hooks';

/** A checkout closes an instant before its result page starts to load: the gift must not slip in between. */
const CALM_MS = 300;

/** True at once when the screen gets busy, false only after it has been free for a moment. */
function useBusyUntilCalm(isBusy: boolean): boolean {
  const [isCalm, setIsCalm] = useState(false);

  useEffect(() => {
    if (isBusy) return undefined;

    const timer = setTimeout(() => setIsCalm(true), CALM_MS);

    return () => {
      clearTimeout(timer);
      setIsCalm(false);
    };
  }, [isBusy]);

  return isBusy || !isCalm;
}

/**
 * What may greet a signed-in person on entering the app, one at a time: the unclaimed gift first,
 * then the medals just won and then the survey, each on another visit (ADR-074, addendum 2026-12-20; ADR-099).
 * A survey already open is never cut.
 */
export function EntryPopups() {
  const isScreenBusy = useAreCampaignsOnHold();
  const isLeavingPage = useRouterLoading();
  const [isGiftFirst, setIsGiftFirst] = useState(true);
  const [isMedalFirst, setIsMedalFirst] = useState(true);
  const [isSurveyOpen, setIsSurveyOpen] = useState(false);
  const isBlocked = useBusyUntilCalm(isScreenBusy || isSurveyOpen || isLeavingPage);

  return (
    <>
      <GiftClaimPopupHost isBlocked={isBlocked} onPriorityChange={setIsGiftFirst} />
      <MedalCelebrationHost isBlocked={isBlocked || isGiftFirst} onPriorityChange={setIsMedalFirst} />
      <CampaignOverlayHost isHeld={(isGiftFirst || isMedalFirst) && !isSurveyOpen} onOpenChange={setIsSurveyOpen} />
    </>
  );
}
