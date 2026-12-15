import { useMemo } from 'react';
import { useSearchParams } from 'react-router';

import { GiftClaimLanding } from '@components/modules/gifts';
import { SecurityGuard } from '@contexts';
import { getPendingGiftClaim, giftClaimKeyFromSearch } from '@helpers';

/** Public gift page: `?code=` from the card QR or `?token=` from the email (ADR-074). */
function GiftClaimPage() {
  const [searchParams] = useSearchParams();
  const claimKey = useMemo(() => giftClaimKeyFromSearch(searchParams) ?? getPendingGiftClaim(), [searchParams]);

  return <GiftClaimLanding claimKey={claimKey} />;
}

export const SecureGiftClaimPage = SecurityGuard(GiftClaimPage);
